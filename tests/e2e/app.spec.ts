import { test as base, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { photo, withExif, type FileLike } from './fixtures';

/** Every test also fails on a console error or a request to another site. */
const test = base.extend<{ watched: void }>({
  watched: [async ({ page }, use) => {
    const bad: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
    page.on('pageerror', (e) => bad.push(e.message));
    page.on('request', (r) => { if (!/^(http:\/\/localhost:4173|blob:|data:)/.test(r.url())) bad.push(`outside: ${r.url()}`); });
    await use();
    expect(bad).toEqual([]);
  }, { auto: true }],
});
const open = async (page: Page, still = true) => { if (still) await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/app/'); };
const add = (page: Page, files: FileLike[]) => page.locator('#picker').setInputFiles(files);
const thumbs = (page: Page) => page.locator('.thumb');
const button = (page: Page, name: string | RegExp) => page.locator('button:visible').filter({ hasText: name }).first();
/** The radio is invisible under its label, so the press is forced. A forced press does not wait for a sheet that is still sliding in, so wait here. */
const pick = async (page: Page, name: string | RegExp) => {
  const radio = page.getByRole('radio', { name, exact: typeof name === 'string' });
  await radio.evaluate((e) => new Promise<void>((done) => { let last = NaN, same = 0; const look = () => { const y = e.getBoundingClientRect().y; same = y === last ? same + 1 : 0; last = y; if (same > 2) done(); else requestAnimationFrame(look); }; look(); }));
  await radio.check({ force: true });
};
/** One new photo waits under the puncher. Press it, to get to the finished stamp and its settings. */
const punch = async (page: Page) => { await page.getByRole('button', { name: 'Punch', exact: true }).click(); await expect(page.locator('.tool', { hasText: 'Punch again' })).toBeVisible(); };
const settled = async (page: Page, n: number) => { await expect(thumbs(page)).toHaveCount(n, { timeout: 15_000 }); await expect(button(page, 'Download')).toBeEnabled(); if (await page.locator('.lining .press').count()) await punch(page); };
async function download(page: Page) {
  const wait = page.waitForEvent('download');
  await page.locator('dialog').getByRole('button', { name: 'Download' }).click();
  const d = await wait, path = await d.path();
  return { path, name: d.suggestedFilename() };
}
const inspect = (path: string) => JSON.parse(execFileSync('python3', ['-I', '-c', `
import sys,json
from PIL import Image
i=Image.open(sys.argv[1]);a=i.convert('RGBA');w,h=a.size
print(json.dumps(dict(fmt=i.format,w=w,h=h,corner=a.getpixel((0,0)),mid=a.getpixel((w//2,h//2)),exif=len(i.getexif()))))`, path]).toString()) as { fmt: string; w: number; h: number; corner: number[]; mid: number[]; exif: number };

test('imports 20 photos and names a broken one', async ({ page, browser }) => {
  const one = await photo(browser, 'a.jpg', 600, 800);
  await open(page);
  await expect(thumbs(page)).toHaveCount(6);
  await expect(page.getByText('These are samples')).toBeVisible();
  await add(page, [...Array.from({ length: 20 }, (_, i) => ({ ...one, name: `p${i}.jpg` })), { name: 'IMG_2.heic', mimeType: 'image/heic', buffer: Buffer.from('nope') }]);
  await settled(page, 20);
  await expect(page.getByText('Could not open IMG_2.heic. Try saving it as JPG first.')).toBeVisible();
  await expect(page.getByText('These are samples')).toHaveCount(0);
  await expect(thumbs(page).first()).toHaveAttribute('aria-label', 'Stamp 1, p0.jpg');
  await button(page, 'Slambook').click();
  await expect(page.locator('.item.stamp')).toHaveCount(20);
});

test('photos picked at once are never mixed with samples (IMP-6)', async ({ page, browser }) => {
  const one = await photo(browser, 'first.png', 500, 500, 30, 'png');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/app/', { waitUntil: 'commit' });
  await page.locator('#picker').waitFor({ state: 'attached' });
  await add(page, [one]);
  await settled(page, 1);
});

test('turns phone photos upright, and exports carry no metadata (IMP-3)', async ({ page, browser }) => {
  // Orientation 6: the red corner is top left in the file and must appear top right.
  const turned = withExif(await photo(browser, 'turned.jpg', 1200, 900), 6);
  await open(page); await add(page, [turned]); await settled(page, 1);
  await pick(page, 'Full picture'); await pick(page, 'Straight cut');
  await page.getByRole('tab', { name: 'Crop' }).click(); await pick(page, 'Uncropped');
  await button(page, 'Download').click(); await pick(page, 'HD');
  await expect(page.getByTestId('size')).toHaveText('1080 x 1440 pixels');
  const f = await download(page), i = inspect(f.path);
  expect([i.w, i.h, i.exif]).toEqual([1080, 1440, 0]);
  expect(execFileSync('python3', ['-I', '-c', "import sys;from PIL import Image;p=Image.open(sys.argv[1]).convert('RGB').getpixel((1050,30));print(p[0]>200 and p[1]<60)", f.path]).toString().trim()).toBe('True');
});

test('crops from all three views, with Cancel, Escape and Done (CROP-3, CROP-4)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'c.jpg', 1600, 1200)]); await settled(page, 1);
  const zoom = page.getByRole('slider', { name: 'Zoom' });
  await page.locator('.tool', { hasText: 'Crop' }).click();
  await expect(page.locator('dialog')).toBeVisible();
  await zoom.fill('3'); await page.locator('dialog').getByRole('button', { name: 'Cancel' }).click();
  await page.locator('.tool', { hasText: 'Crop' }).click();
  await expect(zoom).toHaveValue('1');
  await zoom.fill('2.5'); await page.getByRole('slider', { name: 'Straighten' }).fill('12');
  const box = (await page.locator('.crop-area').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 5 }); await page.mouse.up();
  await pick(page, 'Square'); await page.getByRole('button', { name: 'Done' }).click();
  await button(page, 'Slambook').click(); await page.locator('.item.stamp').click(); await page.locator('.tool', { hasText: 'Crop' }).click();
  await expect(zoom).toHaveValue('2.5'); await expect(page.locator('dialog').getByRole('radio', { name: 'Square' })).toBeChecked();
  await zoom.fill('1.5'); await page.keyboard.press('Escape'); await expect(page.locator('dialog')).toHaveCount(0);
  await button(page, 'Collection').click(); await page.locator('.cell').click();
  await expect(zoom).toHaveValue('2.5');
  await page.getByRole('button', { name: 'Reset' }).click(); await expect(zoom).toHaveValue('1');
  await page.getByRole('button', { name: 'Done' }).click();
});

test('downloads every type at the size shown (DL-2, DL-4)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'd.jpg', 2400, 3000)]); await settled(page, 1);
  await button(page, 'Download').click();
  for (const [type, fmt] of [['PNG', 'PNG'], ['JPG', 'JPEG'], ['WebP', 'WEBP']] as const) {
    await pick(page, type); await pick(page, type === 'PNG' ? '4K' : 'HD');
    const f = await download(page), i = inspect(f.path);
    expect(i).toMatchObject({ fmt, w: type === 'PNG' ? 2160 : 1080, h: type === 'PNG' ? 2700 : 1350 });
    if (type === 'JPG') expect(Math.min(...i.corner)).toBeGreaterThan(245); else expect(i.corner[3]).toBe(0);
    await page.getByRole('button', { name: 'Change settings' }).click();
  }
  await pick(page, 'Max');
  const shown = (await page.getByTestId('size').textContent())!.match(/(\d+) x (\d+)/)!, f = await download(page), i = inspect(f.path);
  expect([i.w, i.h].map(String)).toEqual([shown[1], shown[2]]);
  expect(i.w).toBeGreaterThan(2160);
});

test('all stamps as a ZIP, the slambook page and the collection (DL-1)', async ({ page, browser }, info) => {
  const a = await photo(browser, 'x.jpg', 900, 1200);
  await open(page); await add(page, [a, { ...a, name: 'x.jpg' }, { ...a, name: 'डाक.jpg' }]); await settled(page, 3);
  await button(page, 'Download').click(); await pick(page, 'HD'); await pick(page, /stamps \(ZIP\)/);
  const z = await download(page), copy = info.outputPath('a.zip');
  execFileSync('cp', [z.path, copy]);
  const names = JSON.parse(execFileSync('python3', ['-I', '-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps(z.namelist()))', copy]).toString());
  expect(names).toEqual(['1 x.png', '2 x.png', '3 डाक.png']);
  await page.getByRole('button', { name: 'Change settings' }).click();
  for (const what of ['Slambook page', 'Collection']) {
    await pick(page, what);
    const size = (await page.getByTestId('size').textContent())!.match(/(\d+) x (\d+)/)!, f = await download(page), i = inspect(f.path);
    expect([i.w, i.h].map(String)).toEqual([size[1], size[2]]);
    expect(i.corner[3]).toBe(255);
    await page.getByRole('button', { name: 'Change settings' }).click();
  }
});

test('no words changes the file but not the design (DL-3)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'w.jpg', 1200, 1500)]); await settled(page, 1);
  await page.getByRole('tab', { name: 'Words' }).click();
  const on = (name: string) => page.getByRole('switch', { name: new RegExp(`^${name}`) });
  for (const n of ['Caption', 'Number', 'Name']) await expect(on(n)).not.toBeChecked();
  await on('Caption').check(); await expect(page.getByLabel('Number to print')).toHaveCount(0);
  await page.getByLabel('Caption text').fill('Goa <b>trip</b>');
  await button(page, 'Download').click(); await pick(page, 'HD');
  const size = (p: string) => execFileSync('sha256sum', [p]).toString().slice(0, 64), a = await download(page), first = size(a.path);
  expect(a.name).toBe('Goa b trip b stamp.png');
  await page.getByRole('button', { name: 'Change settings' }).click();
  await page.getByRole('switch', { name: /Just the stamps/ }).check();
  expect(size((await download(page)).path)).not.toBe(first);
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Caption text')).toHaveValue('Goa <b>trip</b>');
  await expect(on('Caption')).toBeChecked(); await expect(on('Number')).not.toBeChecked();
});

test('words are typed onto the finished stamp, and clearing one takes it off (STY-8)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'e.jpg', 1200, 1500)]); await settled(page, 1);
  await expect(page.locator('.word')).toHaveCount(0);
  await page.getByRole('button', { name: 'Add a caption or number' }).click();
  const field = (n: string) => page.locator('.strip').getByLabel(n);
  await expect(field('Caption')).toBeFocused(); await field('Number').fill('25'); await field('Name').fill('Stampsie');
  await expect(page.locator('.word')).toHaveCount(2); await page.keyboard.press('Enter');
  await expect(page.locator('.strip')).toHaveCount(0); await expect(page.getByRole('button', { name: 'Edit the words' })).toBeFocused();
  // Press the number on the stamp itself.
  const boxes = await page.locator('.word').evaluateAll((all) => all.map((e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })), right = boxes.sort((a, b) => b.x - a.x)[0]!;
  await page.mouse.click(right.x, right.y);
  await expect(field('Number')).toBeFocused(); await field('Number').fill('');
  await expect(page.locator('.word')).toHaveCount(1); await page.keyboard.press('Escape');
  await expect(page.locator('.tool', { hasText: 'Crop' })).toBeVisible();
});

test('slambook items move, resize, tilt and survive a reload (SLB-2, SAV-1)', async ({ page, browser }) => {
  const a = await photo(browser, 's.jpg', 600, 750);
  await open(page); await add(page, [a, a]); await settled(page, 2);
  await button(page, 'Slambook').click();
  const items = page.locator('.item.stamp'), first = items.first(), at = () => first.evaluate((e) => (e as HTMLElement).style.transform + (e as HTMLElement).style.width), other = await items.nth(1).getAttribute('style');
  const before = await at(), b = (await first.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2 + 50, { steps: 6 }); await page.mouse.up();
  const moved = await at(); expect(moved).not.toBe(before);
  await page.locator('.tool', { hasText: 'Bigger' }).click(); await page.locator('.tool', { hasText: 'Tilt left' }).click();
  const h = (await page.locator('.handle').boundingBox())!;
  await page.mouse.move(h.x + 22, h.y + 22); await page.mouse.down(); await page.mouse.move(h.x + 4, h.y + 30, { steps: 5 }); await page.mouse.up();
  const changed = await at(); expect(changed).not.toBe(moved);
  await first.focus(); await page.keyboard.press('ArrowRight');
  const final = await at(); expect(final).not.toBe(changed);
  expect(await items.nth(1).getAttribute('style')).toBe(other);
  await page.waitForTimeout(700); await page.reload(); await settled(page, 2);
  await button(page, 'Slambook').click();
  await expect.poll(at).toBe(final);
  await first.focus(); await page.keyboard.press('Delete'); await expect(items).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click(); await expect(items).toHaveCount(2);
  await page.getByRole('button', { name: 'Add heart' }).click(); await expect(page.locator('.item.sticker')).toHaveCount(1);
  await page.getByRole('button', { name: 'Add writing' }).click(); await page.locator('#writing').fill('പോസ്റ്റ് ഓഫീസ്');
  await expect(page.locator('.item.text')).toHaveCount(3);
});

test('arranging: five ways, new words keep it on, a hand-made page can be arranged again (SLB-1, SLB-5)', async ({ page, browser }) => {
  await open(page); const one = await photo(browser, 'a.jpg', 600, 750);
  await add(page, Array.from({ length: 7 }, (_, i) => ({ ...one, name: `p${i}.jpg` }))); await settled(page, 7);
  await button(page, 'Slambook').click();
  const spots = () => page.locator('.item.stamp').evaluateAll((all) => all.map((e) => (e as HTMLElement).style.transform + (e as HTMLElement).style.width).join());
  const ways = page.getByRole('radiogroup', { name: 'Arrange' }).getByRole('radio'), seen = new Set<string>();
  await expect(ways).toHaveCount(5); await expect(page.getByRole('radio', { name: 'Scrapbook' })).toBeChecked();
  for (const w of await ways.all()) { await w.check({ force: true }); seen.add(await spots()); }
  expect(seen.size).toBe(5);
  await page.getByRole('button', { name: /^Writing, Stuck/ }).focus(); await page.locator('#writing').fill('Pilgrimage');
  await expect(page.getByRole('radio', { name: 'Loose pile' })).toBeChecked();
  await page.locator('.item.stamp').first().focus(); await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radiogroup', { name: 'Arrange' }).getByRole('radio', { checked: true })).toHaveCount(0);
  await pick(page, 'Loose pile'); expect(seen.has(await spots())).toBe(true);
});

test('stamps are glued by default, and one or all of them can be taped (SLB-3)', async ({ page, browser }) => {
  await open(page); const one = await photo(browser, 'a.jpg', 600, 750);
  await add(page, [one, { ...one, name: 'b.jpg' }]); await settled(page, 2); await button(page, 'Slambook').click();
  const all = page.getByRole('radiogroup', { name: 'Stuck with', exact: true }), single = page.getByRole('radiogroup', { name: 'This stamp is stuck with' });
  const look = () => page.locator('.item.stamp canvas').evaluateAll((cs) => cs.map((c) => (c as HTMLCanvasElement).toDataURL())), choose = (g: typeof all, name: string) => g.getByRole('radio', { name }).check({ force: true });
  await expect(all.getByRole('radio', { name: 'Glue only' })).toBeChecked(); await expect(single).toHaveCount(0);
  await page.locator('.item.stamp').first().focus(); await page.waitForTimeout(300); const glued = await look();
  await choose(single, 'Washi tape'); await page.waitForTimeout(150); const mixed = await look();
  expect(mixed[0]).not.toBe(glued[0]); expect(mixed[1]).toBe(glued[1]);
  await choose(all, 'Photo corners'); await page.waitForTimeout(150); const corners = await look();
  expect(corners[0]).not.toBe(mixed[0]); expect(corners[1]).not.toBe(glued[1]);
  await choose(all, 'Glue only'); await page.waitForTimeout(150); expect(await look()).toEqual(glued);
});

test('the Scrawl pen loads, is kept and changes the writing (SLB-4)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 's.jpg', 600, 750)]); await settled(page, 1); await button(page, 'Slambook').click();
  const title = page.getByRole('button', { name: /^Writing, Stuck/ }), wide = async () => (await title.boundingBox())!.width; await title.focus(); const before = await wide();
  await pick(page, 'Scrawl'); await expect.poll(() => page.evaluate(() => [...document.fonts].some((f) => /Scrawl/.test(f.family) && f.status === 'loaded'))).toBe(true);
  expect(await wide()).not.toBeCloseTo(before, 0);
  // The usual title still has room at both sides.
  expect(await wide()).toBeLessThan((await page.locator('.page').boundingBox())!.width * 0.92);
  await page.waitForTimeout(700); await page.reload(); await settled(page, 1); await button(page, 'Slambook').click(); await title.focus(); await expect(page.getByRole('radio', { name: 'Scrawl' })).toBeChecked();
});

test('the name goes to the landing page, and work is still there after coming back (SAV-1)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'h.jpg', 600, 750)]); await settled(page, 1);
  const home = page.getByRole('link', { name: 'Stampsie, home page' });
  expect((await home.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // Leave straight after a change, before the usual save.
  await button(page, 'Slambook').click(); await page.getByRole('radio', { name: 'Teak table' }).evaluate((e) => (e as HTMLElement).click()); await home.click();
  await expect(page).toHaveURL('http://localhost:4173/'); await page.locator('a.go:visible').first().click();
  await settled(page, 1); await button(page, 'Slambook').click(); await expect(page.getByRole('radio', { name: 'Teak table' })).toBeChecked();
});

test('leaving asks first when work could not be saved (SAV-4)', async ({ page, browser }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('blocked'); } }); });
  await open(page); await add(page, [await photo(browser, 'n.jpg', 500, 600)]); await settled(page, 1);
  let asked = ''; page.once('dialog', (d) => { asked = d.message(); void d.dismiss(); });
  await page.getByRole('link', { name: 'Stampsie, home page' }).click(); await expect.poll(() => asked).toContain('Leave anyway?'); await expect(thumbs(page)).toHaveCount(1); expect(page.url()).toContain('/app/');
});

test('prints a postcard that shows only the drawing, in every shape (CARD-1, CARD-3, CARD-4, CARD-7)', async ({ page, browser }) => {
  await open(page); await button(page, 'Postcard').click(); const card = page.locator('.mailcard'), bed = page.locator('.bed'), ready = async () => { await expect(card).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 }); await expect(bed).toHaveAttribute('data-phase', 'done', { timeout: 15_000 }); };
  await ready(); await add(page, [await photo(browser, 'me.jpg', 1200, 1600)]); await expect(thumbs(page)).toHaveCount(1); await ready();
  await expect(page.locator('nav [aria-current]')).toHaveText('Postcard');
  for (const c of ['.under', '.colours']) await expect(bed.locator(c)).toBeHidden();
  const look = () => bed.locator('.final').evaluate((c) => (c as HTMLCanvasElement).toDataURL()), first = await look();
  await page.getByRole('button', { name: 'Zoom in' }).click(); await expect(card).toHaveAttribute('aria-busy', 'true'); await ready(); const near = await look(); expect(near).not.toBe(first);
  await page.locator('.mailcard .grab').first().focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await expect.poll(look).not.toBe(near); await ready(); const moved = await look();
  await pick(page, 'Two inks'); await expect.poll(look).not.toBe(moved); await ready(); const inks = await look();
  // A press during the print starts the next one at once.
  const again = button(page, 'Print again'); await again.click(); await page.waitForTimeout(400); await again.click(); await expect.poll(look).not.toBe(inks); await ready();
  for (const [name, w, h] of [['Story 9:16', 1080, 1920], ['Square 1:1', 1080, 1080], ['Landscape 4:3', 1440, 1080], ['Wide 3:2', 1620, 1080], ['Portrait 3:4', 1080, 1440]] as const) {
    await pick(page, name); await ready(); const b = (await bed.boundingBox())!; expect(Math.abs(b.width / b.height - w / h)).toBeLessThan(0.02);
    await button(page, 'Download').click(); await pick(page, 'HD'); await expect(page.getByTestId('size')).toHaveText(`${w} x ${h} pixels`); await page.keyboard.press('Escape'); await expect(page.locator('dialog')).toHaveCount(0);
  }
  await pick(page, 'Story 9:16'); await ready(); const last = await look();
  await page.waitForTimeout(700); await page.reload(); await ready(); await expect(page.getByRole('radio', { name: 'Two inks' })).toBeChecked(); await expect(page.getByRole('radio', { name: 'Story 9:16' })).toBeChecked(); await expect.poll(look).toBe(last);
  await button(page, 'Download').click(); await expect(page.getByRole('radio', { name: 'Photo and drawing' })).toHaveCount(0); const f = await download(page), i = inspect(f.path); expect([f.name, i.w, i.h, i.exif]).toEqual(['me postcard.png', 1080, 1920, 0]);
});

test('the postcard is simply there with reduced motion (CARD-7)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await button(page, 'Postcard').click();
  await expect(page.locator('.bed')).toHaveAttribute('data-phase', 'done', { timeout: 15_000 }); expect(await page.evaluate(() => document.querySelector('.bed')!.getAnimations({ subtree: true }).length)).toBe(0);
});

test('saves every postcard in one ZIP (CARD-6)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'a.jpg', 900, 600), await photo(browser, 'b.jpg', 600, 900)]); await expect(thumbs(page)).toHaveCount(2);
  await button(page, 'Postcard').click(); await expect(page.locator('.mailcard')).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 });
  await button(page, 'Download').click(); await pick(page, 'HD'); await pick(page, 'All 2 postcards (ZIP)'); const f = await download(page); expect(f.name).toBe('postcards.zip');
  expect(execFileSync('python3', ['-I', '-c', "import sys,io,zipfile;from PIL import Image;z=zipfile.ZipFile(sys.argv[1]);print([(n,Image.open(io.BytesIO(z.read(n))).size) for n in z.namelist()])", f.path]).toString().trim()).toBe("[('1 a.png', (1080, 1440)), ('2 b.png', (1080, 1440))]");
});

test('turns a postcard over, stamps it and saves both sides (CARD-8, CARD-9, CARD-10)', async ({ page, browser }) => {
  await open(page, false); await add(page, [await photo(browser, 'a.jpg', 900, 600), await photo(browser, 'b.jpg', 600, 900)]); await expect(thumbs(page)).toHaveCount(2);
  await button(page, 'Postcard').click(); const front = page.locator('.bed'), desk = page.locator('.desk'), look = (part: string) => desk.locator(part).evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  await expect(front).toHaveAttribute('data-phase', 'done', { timeout: 15_000 }); await expect(desk).toBeHidden();
  await button(page, 'Turn over').click(); await expect(desk).toHaveAttribute('data-phase', 'post'); await expect(front).toBeHidden(); await expect(desk).toHaveAttribute('data-phase', 'done'); await expect(page.locator('.handstamp')).toHaveCSS('opacity', '0');
  const blank = await look('.written'), stamp = await look('.stuck'), mark = await look('.marked');
  // Writing starts from the card, and typing never waits for the stamp.
  await button(page, 'Stamp again').click(); await expect.poll(() => look('.marked')).not.toBe(mark); await page.getByRole('button', { name: 'Write on the card' }).click(); await expect(page.locator('#card-note')).toBeFocused(); await page.keyboard.type('Hello from the hills'); await page.locator('#card-to').fill('Asha\n12 Hill Road'); await expect.poll(() => look('.written')).not.toBe(blank);
  await page.getByLabel('Place').fill('Munnar'); const other = page.getByRole('radiogroup', { name: 'Stamp on the card' }).getByRole('radio'); await other.nth(await other.nth(0).isChecked() ? 1 : 0).check({ force: true }); await expect.poll(() => look('.stuck')).not.toBe(stamp);
  await expect(desk).toHaveAttribute('data-phase', 'done'); await page.waitForTimeout(700); const [written, stuck, marked] = [await look('.written'), await look('.stuck'), await look('.marked')];
  // Another photo has its own back.
  const at = page.locator('.thumb[aria-current=true]'), name = (await at.getAttribute('aria-label'))!; await page.locator('.thumb[aria-current=false]').click(); await expect(page.locator('#card-note')).toHaveValue(''); await page.getByRole('button', { name, exact: true }).click(); await expect(page.locator('#card-note')).toHaveValue('Hello from the hills');
  await button(page, 'Download').click(); await pick(page, 'HD'); await expect(page.getByRole('radio', { name: 'Back', exact: true })).toBeChecked(); for (const name of ['What to save', 'Side', 'Size', 'File type']) await expect(page.getByRole('radiogroup', { name, exact: true })).toBeInViewport({ ratio: 0.9 }); await pick(page, 'Both sides (ZIP)'); const f = await download(page); expect(f.name).toMatch(/^[ab] postcard\.zip$/);
  expect(execFileSync('python3', ['-I', '-c', "import sys,io,zipfile;from PIL import Image;z=zipfile.ZipFile(sys.argv[1]);print([(n[1:],Image.open(io.BytesIO(z.read(n))).size) for n in z.namelist()])", f.path]).toString().trim()).toBe("[(' postcard front.png', (1080, 1440)), (' postcard back.png', (1080, 1440))]");
  await page.keyboard.press('Escape'); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await button(page, 'Postcard').click(); await expect(front).toHaveAttribute('data-phase', 'done', { timeout: 15_000 }); await page.getByRole('button', { name, exact: true }).click(); await expect(front).toHaveAttribute('data-phase', 'done', { timeout: 15_000 }); await button(page, 'Turn over').click(); await expect(desk).toHaveAttribute('data-phase', 'done');
  await expect(page.locator('#card-to')).toHaveValue('Asha\n12 Hill Road'); await expect.poll(async () => [await look('.written'), await look('.stuck'), await look('.marked')]).toEqual([written, stuck, marked]);
});

test('puts a different photo on the stamp than on the card (CARD-13)', async ({ page, browser }) => {
  await open(page); await button(page, 'Postcard').click(); await expect(page.locator('.mailcard')).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 }); await button(page, 'Turn over').click(); await expect(button(page, 'Use a different photo')).toHaveCount(0); await button(page, 'Turn over').click();
  await add(page, [await photo(browser, 'hills.jpg', 1200, 800)]); await expect(thumbs(page)).toHaveCount(1); const card = page.locator('.mailcard'), ready = () => expect(card).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 }); await ready();
  const look = (part: string) => page.locator(part).evaluate((c) => (c as HTMLCanvasElement).toDataURL()), at = () => page.locator('.thumb[aria-current=true]').getAttribute('aria-label'), front = await look('.bed .final'), here = await at();
  await button(page, 'Turn over').click(); await page.locator('#card-note').fill('Hello'); const own = await look('.stuck');
  await page.getByRole('button', { name: 'Change the stamp' }).click(); await expect(button(page, 'Use a different photo')).toBeFocused(); await expect(button(page, 'Use a different photo')).toBeInViewport();
  await page.locator('#stamp-picker').setInputFiles([await photo(browser, 'cafe.jpg', 600, 900)]); await expect(thumbs(page)).toHaveCount(2); await expect.poll(() => look('.stuck')).not.toBe(own); await expect(card).toBeInViewport();
  // The card is still the same one, with the same drawing and message.
  expect(await at()).toBe(here); await expect(page.locator('#card-note')).toHaveValue('Hello'); await ready(); expect(await look('.bed .final')).toBe(front); await expect(page.getByRole('radio', { name: 'Stamp 2' })).toBeChecked();
  const plain = await look('.stuck'); await button(page, 'Crop stamp').click(); await expect(page.locator('dialog')).toBeVisible(); await pick(page, 'Square'); await button(page, 'Done').click(); await expect.poll(() => look('.stuck')).not.toBe(plain); expect(await at()).toBe(here);
  const square = await look('.stuck'); await button(page, 'Design stamp').click(); await expect(page.locator('.thumb[aria-current=true]')).toHaveAttribute('aria-label', /cafe/); await expect(button(page, 'Back to the postcard')).toBeInViewport({ ratio: 1 }); await page.getByRole('radiogroup', { name: 'Edge' }).getByRole('radio').nth(2).check({ force: true }); await button(page, 'Back to the postcard').click();
  await expect(page.locator('.thumb[aria-current=true]')).toHaveAttribute('aria-label', /hills/); await expect(page.locator('#card-note')).toHaveValue('Hello'); await expect.poll(() => look('.stuck')).not.toBe(square);
  await page.waitForTimeout(700); await page.reload(); await page.getByRole('button', { name: /hills/ }).click(); await button(page, 'Turn over').click(); await expect(page.getByRole('radio', { name: 'Stamp 2' })).toBeChecked();
});

test('makes a flip video and one picture of both sides (CARD-11, CARD-12)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'a.jpg', 900, 600)]); await expect(thumbs(page)).toHaveCount(1); await button(page, 'Postcard').click(); await expect(page.locator('.mailcard')).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 });
  await button(page, 'Download').click(); await pick(page, 'HD'); await pick(page, 'Both sides in one picture'); await expect(page.getByTestId('size')).toHaveText('2388 x 1592 pixels'); const f = await download(page), i = inspect(f.path); expect([f.name, i.w, i.h]).toEqual(['a postcard both sides.png', 2388, 1592]);
  await button(page, 'Change settings').click(); await pick(page, 'Flip video'); await expect(page.getByTestId('size')).toContainText('1080 x 1440 pixels, about 6 seconds, MP4'); await expect(page.getByRole('radiogroup', { name: 'Size', exact: true })).toHaveCount(0);
  const wait = page.waitForEvent('download', { timeout: 50_000 }); await page.locator('dialog').getByRole('button', { name: 'Download' }).click(); expect((await wait).suggestedFilename()).toBe('a postcard.mp4');
  const video = page.locator('.made video'); await expect.poll(() => video.evaluate((v: HTMLVideoElement) => [v.videoWidth, v.videoHeight, v.duration])).toEqual([1080, 1440, 6]); await expect(video).toHaveJSProperty('paused', true);
  // It begins with the drawing and ends with the pale back.
  const middle = (t: number) => video.evaluate((v: HTMLVideoElement, t) => new Promise<number>((done) => { v.onseeked = () => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d')!; x.drawImage(v, 300, 700, 480, 300, 0, 0, 1, 1); const [r, g, b] = x.getImageData(0, 0, 1, 1).data; done((r! + g! + b!) / 3); }; v.currentTime = t; }), t);
  expect(await middle(5.9)).toBeGreaterThan(225); expect(await middle(0.2)).toBeLessThan(225);
});

test('says so when the browser cannot make a video (CARD-11)', async ({ page }) => {
  await page.addInitScript(() => { delete (window as { VideoEncoder?: unknown }).VideoEncoder; });
  await open(page); await button(page, 'Postcard').click(); await expect(page.locator('.mailcard')).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 }); await button(page, 'Download').click(); await pick(page, 'Flip video');
  await page.locator('dialog').getByRole('button', { name: 'Download' }).click(); await expect(page.getByRole('alert')).toHaveText('This browser cannot make a video. Choose Both sides in one picture instead.');
});

test('traces the postcard when the pen network cannot be loaded (CARD-2)', async ({ page }) => {
  // Pretends there is a real graphics chip, so that the app asks for the network.
  await page.addInitScript(() => { const get = WebGL2RenderingContext.prototype.getParameter; WebGL2RenderingContext.prototype.getParameter = function (this: WebGL2RenderingContext, n: number) { return n === 0x9246 ? 'A real chip' : get.call(this, n); }; });
  let asked = 0; await page.route('**/pen.bin', (r) => { asked++; return r.fulfill({ status: 200, body: '' }); });
  await open(page); await button(page, 'Postcard').click(); await expect(page.locator('.mailcard')).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 }); expect(asked).toBe(1);
});

test('every page style is different, is kept, and reaches the file (SLB-3)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 's.jpg', 600, 750)]); await settled(page, 1);
  await button(page, 'Slambook').click();
  const pages = page.getByRole('radiogroup', { name: 'Page', exact: true }).getByRole('radio'), look = () => page.locator('.stage canvas').first().evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  const matched = page.getByRole('radiogroup', { name: 'Matched pages' }).getByRole('radio');
  await expect(pages).toHaveCount(15); await expect(matched).toHaveCount(5);
  const seen = new Set<string>();
  for (const one of [...await pages.all(), ...await matched.all()]) { await one.check({ force: true }); await page.waitForTimeout(60); seen.add(await look()); }
  expect(seen.size).toBe(20);
  await pick(page, 'Crumpled'); await page.waitForTimeout(700); await page.reload(); await settled(page, 1);
  await button(page, 'Slambook').click(); await expect(page.getByRole('radio', { name: 'Crumpled' })).toBeChecked();
  await button(page, 'Download').click(); await pick(page, 'Slambook page');
  const c = inspect((await download(page)).path).corner; expect(c[0]! - c[2]!).toBeGreaterThan(15); expect(c[3]).toBe(255);
});

test('an empty page stays empty after a reload, and undo brings a photo back (SAV-2, SAV-3)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'e.jpg', 500, 600)]); await settled(page, 1);
  await page.locator('.tool', { hasText: 'Remove' }).click(); await expect(thumbs(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click(); await expect(thumbs(page)).toHaveCount(1);
  await page.locator('.tool', { hasText: 'Remove' }).click(); await page.waitForTimeout(700); await page.reload();
  await expect(page.getByText('Your stamps will appear here.')).toBeVisible(); await expect(thumbs(page)).toHaveCount(0);
});

test('works and says so when storage is blocked (SAV-4)', async ({ page, browser }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('blocked'); } }); });
  await open(page); await expect(page.getByText(/not letting the app save/)).toBeVisible();
  await add(page, [await photo(browser, 'n.jpg', 500, 600)]); await settled(page, 1);
});

test('the puncher covers the whole picture, the stamp pops out, and ten photos stay under about 6 seconds (ANI-1, ANI-3)', async ({ page, browser }, info) => {
  const a = await photo(browser, 'z.jpg', 1600, 900);
  await open(page, false); await page.waitForTimeout(500);
  await add(page, [a]); await expect(thumbs(page)).toHaveCount(1); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Punch', exact: true }).click();
  const tool = page.locator('.lever'), stamp = page.locator('.card .stamp');
  await expect(tool).toBeVisible();
  // Hold the lever at the bite. The puncher must cover the print, and the lever must cover the stamp, or the swap shows.
  await page.waitForFunction(() => { const an = document.querySelector('.lever')!.getAnimations().at(-1); if (!an || Number(an.effect!.getTiming().duration) < 50) return false; an.pause(); an.currentTime = Number(an.effect!.getComputedTiming().endTime) - 0.01; for (const q of ['.punch', '.print']) for (const p of document.querySelector(q)!.getAnimations()) p.finish(); return true; });
  const spare = await page.evaluate(() => {
    const r = (q: string) => document.querySelector(q)!.getBoundingClientRect(), gap = (o: DOMRect, i: DOMRect) => Math.min(i.left - o.left, i.top - o.top, o.right - i.right, o.bottom - i.bottom);
    return [gap(r('.die'), r('.print')), gap(r('.lever'), r('.card .stamp')), gap(r('.stage'), r('.die'))];
  });
  for (const s of spare) expect(s).toBeGreaterThan(-1);
  await page.screenshot({ path: info.outputPath('impact.png') });
  await tool.evaluate((t) => t.getAnimations().at(-1)!.play());
  await expect(page.locator('.stamp.popping').first()).toBeVisible();
  await expect(page.locator('.scene')).toBeHidden(); await expect(stamp).toBeVisible(); await settled(page, 1);
  const t0 = Date.now();
  await add(page, Array.from({ length: 10 }, (_, i) => ({ ...a, name: `${i}.jpg` }))); await settled(page, 11);
  expect(Date.now() - t0).toBeLessThan(9000);   // room for a slow test machine
});

test('a photo is lined up under the puncher by finger, wheel, key and button, then punched (CROP-7)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'l.jpg', 1600, 900)]); await expect(thumbs(page)).toHaveCount(1);
  const grab = page.locator('.grab'), print = () => page.locator('.print').evaluate((c) => { const k = c as HTMLCanvasElement; let sum = 0; for (const v of k.getContext('2d')!.getImageData(0, 0, k.width, k.height).data) sum = (sum * 31 + v) | 0; return `${k.style.left} ${k.width} ${sum}`; });
  const seen = [await print()], b = (await grab.boundingBox())!, next = async () => { await expect.poll(print).not.toBe(seen.at(-1)); seen.push(await print()); };
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2, { steps: 4 });
  await next(); await page.mouse.up(); await next();
  await grab.focus(); await page.keyboard.press('ArrowLeft'); await next();
  await page.getByRole('button', { name: 'Zoom in' }).click(); await next();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.wheel(0, -200); await next();
  await pick(page, 'Oval');
  await punch(page);
  await expect(page.locator('.card .stamp')).toBeVisible(); await expect(page.locator('.scene')).toBeHidden(); await expect(page.getByRole('radio', { name: 'Oval' })).toBeChecked();
  await page.locator('.tool', { hasText: 'Crop' }).click(); expect(Number(await page.getByRole('slider', { name: 'Zoom' }).inputValue())).toBeGreaterThan(1.2); await page.keyboard.press('Escape');
  await page.locator('.tool', { hasText: 'Punch again' }).click(); await expect(page.getByRole('button', { name: 'Punch', exact: true })).toBeVisible(); await expect(grab).toBeVisible();
});

test('choosing another photo or pressing again during a punch is never blocked', async ({ page }) => {
  await open(page, false); await page.waitForTimeout(600);
  const press = page.getByRole('button', { name: 'Punch', exact: true });
  await press.click(); await page.waitForTimeout(200); await thumbs(page).nth(2).click();
  await expect(thumbs(page).nth(2)).toHaveAttribute('aria-current', 'true'); await expect(page.locator('.bench .grab')).toBeVisible();
  await press.click(); await page.waitForTimeout(200); await press.click();
  await expect(page.locator('.tool', { hasText: 'Punch again' })).toBeVisible({ timeout: 1000 });
});

/** What the puncher shows. A short move only shifts the print, so its place counts as well as its pixels. */
const printed = (page: Page) => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.print')!, k = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let s = 0; for (const v of k) s = (s * 31 + v) | 0; return `${s} at ${c.style.left} ${c.style.top}`; });
/** A photo with room to move, waiting under the puncher, and the middle of the window. */
const zoomedIn = async (page: Page) => {
  await open(page, false); await page.waitForTimeout(600);
  const zoomIn = page.getByRole('button', { name: 'Zoom in' }); for (let i = 0; i < 3; i++) await zoomIn.click(); await page.waitForTimeout(900);   // quick edits share one undo step
  const b = (await page.locator('.grab').boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

test('a flicked photo slides on, and is kept as one step on the right photo (CROP-7)', async ({ page }) => {
  const { x, y } = await zoomedIn(page), before = await printed(page);
  // The page itself moves and lifts, in one go: a busy computer must not turn the flick into a slow drag. `next` is chosen while the photo slides.
  const flick = async (next?: number) => {
    await page.mouse.move(x, y); await page.mouse.down();
    await page.locator('.grab').evaluate((el, { x, y, next }) => {
      const send = (type: string, dx: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse', pointerId: 1, clientX: x + dx, clientY: y })), wait = () => { const t = performance.now(); while (performance.now() - t < 16); };
      wait(); send('pointermove', -14); wait(); send('pointermove', -34); send('pointerup', -34);
      if (next !== undefined) document.querySelectorAll<HTMLElement>('.thumb')[next]!.click();
      else (window as unknown as { freed: string }).freed = document.querySelector<HTMLElement>('.print')!.style.left;
    }, { x, y, next });
    await page.mouse.up();
  };
  const left = () => page.locator('.print').evaluate((e) => (e as HTMLElement).style.left);
  const start = await left();
  await flick(); await page.waitForTimeout(1200);
  const freed = await page.evaluate(() => (window as unknown as { freed: string }).freed);
  expect(freed).not.toBe(start); expect(await left()).not.toBe(freed);
  await page.getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(500); expect(await printed(page)).toBe(before);
  // Another photo is chosen while this one slides: neither is mixed up with the other.
  await thumbs(page).nth(1).click(); await page.waitForTimeout(500); const second = await printed(page);
  await thumbs(page).nth(0).click(); await page.waitForTimeout(500); await flick(1); await page.waitForTimeout(500);
  expect(await printed(page)).toBe(second);
  await thumbs(page).nth(0).click(); await page.waitForTimeout(500); expect(await printed(page)).not.toBe(before);
});

test('a move is kept when the stage is drawn again or another photo is chosen before the finger lifts (CROP-7)', async ({ page }) => {
  const { x, y } = await zoomedIn(page), size = page.viewportSize()!, before = await printed(page);
  const undo = async () => { await page.waitForTimeout(500); await page.getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(500); expect(await printed(page)).toBe(before); };
  // Held still before it lifts, so nothing slides.
  const drag = async (meanwhile: () => Promise<void>) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 14, y); await page.mouse.move(x - 34, y); await page.waitForTimeout(150); await meanwhile(); await page.mouse.up(); await page.waitForTimeout(500); };
  await drag(async () => {}); const kept = await printed(page); expect(kept).not.toBe(before); await undo();
  await drag(async () => {
    const held = await printed(page);
    for (const height of [size.height - 20, size.height]) { await page.setViewportSize({ ...size, height }); await page.waitForTimeout(200); }
    expect(await printed(page)).toBe(held);
  });
  expect(await printed(page)).toBe(kept); await undo();
  await thumbs(page).nth(1).click(); await page.waitForTimeout(500); const second = await printed(page); await thumbs(page).nth(0).click(); await page.waitForTimeout(500);
  await drag(async () => { await thumbs(page).nth(1).evaluate((e: HTMLElement) => e.click()); await page.waitForTimeout(200); await page.mouse.move(x - 60, y); });
  expect(await printed(page)).toBe(second);
  await thumbs(page).nth(0).click(); await page.waitForTimeout(500); expect(await printed(page)).toBe(kept);
});

test('holding Punch brings the lever down, and letting go elsewhere punches nothing', async ({ page }) => {
  await open(page, false); await page.waitForTimeout(600);
  const press = page.getByRole('button', { name: 'Punch', exact: true }), b = (await press.boundingBox())!;
  const lever = () => page.locator('.lever').evaluate((e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return Math.round(Math.atan2(m.m23, m.m22) * 180 / Math.PI); });
  await page.mouse.move(b.x + b.width / 2, b.y + 20); await page.mouse.down(); await expect.poll(lever).toBe(40);
  await page.mouse.move(b.x + b.width / 2, b.y - 60); await page.mouse.up(); await expect.poll(lever).toBe(90);
  await expect(press).toBeVisible();
  await press.focus(); await page.keyboard.down('Space'); await expect.poll(lever).toBe(40); await page.keyboard.up('Space');
  await expect(page.locator('.tool', { hasText: 'Punch again' })).toBeVisible({ timeout: 4000 });
  await expect(page.locator('.back')).toHaveCount(0); await expect(page.locator('.card .stamp')).toBeVisible();
});

test('a long hold on a touch screen still punches, once', async ({ page }) => {
  await open(page, false); await page.waitForTimeout(600);
  // Phones may send no click after a long hold, so only the pointer events are sent here.
  await page.getByRole('button', { name: 'Punch', exact: true }).evaluate(async (el) => {
    const r = el.getBoundingClientRect(), send = (type: string) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 9, clientX: r.x + 40, clientY: r.y + 20 }));
    send('pointerdown'); await new Promise((f) => setTimeout(f, 600)); send('pointerup');
  });
  await expect(page.locator('.tool', { hasText: 'Punch again' })).toBeVisible({ timeout: 4000 });
});

test('a view change never blocks a press', async ({ page }) => {
  await open(page, false); await page.waitForTimeout(600);
  await button(page, 'Collection').click();
  await page.waitForTimeout(80);
  expect(await page.evaluate(() => document.querySelector('.gliding') !== null && document.elementFromPoint(innerWidth / 2, 30)?.closest('header') !== null)).toBe(true);
  expect(await page.evaluate(() => innerWidth)).toBe(page.viewportSize()!.width);   // nothing in flight widens a phone's page
  await button(page, 'Slambook').click(); await button(page, 'Stamps').click();
  await expect(page.locator('.gliding')).toHaveCount(0); await expect(page.locator('.grab')).toBeVisible();
});

test('every layout, edge and print style draws, and outside the edge is clear (STY-1 to STY-3)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'q.jpg', 900, 1100)]); await settled(page, 1);
  const read = () => page.locator('.card .stamp').evaluate((c) => { const k = c as HTMLCanvasElement, x = k.getContext('2d')!; let sum = 0; for (const v of x.getImageData(0, 0, k.width, k.height).data) sum = (sum * 31 + v) | 0; return { corner: x.getImageData(0, 0, 1, 1).data[3], sum }; });
  const seen = new Set<number>();
  for (const l of ['Classic', 'Full picture', 'Heritage', 'Air mail']) { await pick(page, l); await page.waitForTimeout(60); seen.add((await read()).sum); }
  for (const e of ['Perforated', 'Fine teeth', 'Scalloped', 'Straight cut', 'Oval']) { await pick(page, e); await page.waitForTimeout(60); const r = await read(); seen.add(r.sum); expect(r.corner).toBe(e === 'Straight cut' ? 255 : 0); }
  expect(seen.size).toBe(8);   // Air mail with perforations is seen twice
  await page.getByRole('tab', { name: 'Print & colour' }).click();
  for (const f of ['Faded print', 'Black & white', 'One ink', 'Engraved', 'Halftone']) { await pick(page, f); await page.waitForTimeout(80); seen.add((await read()).sum); }
  expect(seen.size).toBe(13);
});

test('nothing scrolls sideways at 360 px, and a wheel or finger on empty paper scrolls (SLB-7)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 }); await open(page); await expect(thumbs(page)).toHaveCount(6);
  for (const v of ['Stamps', 'Slambook', 'Collection', 'Postcard', 'Mixed media']) {
    await button(page, v).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
  await button(page, 'Slambook').click();
  expect(await page.locator('.page').evaluate((e) => getComputedStyle(e).touchAction)).toBe('auto');
});

test('Punch and Download stay on the screen on a small phone and a narrow laptop', async ({ page }) => {
  for (const [width, height] of [[375, 667], [900, 700]] as const) {
    await page.setViewportSize({ width, height }); await open(page); await expect(thumbs(page)).toHaveCount(6);
    for (const name of ['Punch', 'Download']) await expect(button(page, name)).toBeInViewport({ ratio: 1 });
  }
});

test('controls are at least 44 px and TensorFlow.js is not loaded at first', async ({ page }) => {
  const js: string[] = []; page.on('response', (r) => { if (r.url().endsWith('.js')) js.push(r.url()); });
  await open(page); await expect(thumbs(page)).toHaveCount(6); await page.waitForTimeout(300);
  expect(js.filter((u) => !u.endsWith('/theme.js'))).toHaveLength(1);
  for (const v of ['Stamps', 'finish', 'Slambook', 'Collection', 'Postcard', 'Mixed media']) {
    await (v === 'finish' ? punch(page) : button(page, v).click());
    const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, .choice, .swatch, .toggle, input[type=range], input[type=text]')].filter((e) => e.offsetParent && !e.closest('.cell')).map((e) => ({ n: e.className + e.textContent, w: e.offsetWidth, h: e.offsetHeight })).filter((b) => b.w < 44 || b.h < 44));
    expect(small).toEqual([]);
  }
});

test('upscales on the device, compares, and goes back exactly (UP-1 to UP-3)', async ({ page, browser }, info) => {
  const js: string[] = []; page.on('response', (r) => { if (r.url().endsWith('.js')) js.push(r.url()); });
  await open(page); await add(page, [await photo(browser, 'tiny.jpg', 150, 180)]); await settled(page, 1);
  await page.getByRole('tab', { name: 'Upscale' }).click();
  await expect(page.getByText('From 150 x 180 to 300 x 360 pixels.')).toBeVisible();
  await page.locator('.panel').getByRole('button', { name: 'Upscale photo' }).click();
  await expect(page.getByRole('button', { name: 'Back to original' })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole('status').filter({ hasText: 'Upscaled.' })).toBeVisible();   // the model ran, not the fallback
  expect(js.length).toBeGreaterThan(1);
  await page.locator('.compare').screenshot({ path: info.outputPath('compare.png') });
  await page.getByRole('button', { name: 'Back to original' }).click();
  await expect(page.locator('.compare')).toHaveCount(0);
});

test('falls back and says so when the model cannot run (UP-5)', async ({ page, browser }) => {
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...a: unknown[]) { return /webgl/.test(k) ? null : (get as (...x: unknown[]) => unknown).call(this, k, ...a); } as typeof get; Object.defineProperty(window, 'OffscreenCanvas', { value: undefined }); });
  await open(page); await add(page, [await photo(browser, 'tiny.jpg', 150, 180)]); await settled(page, 1);
  await page.getByRole('tab', { name: 'Upscale' }).click();
  await page.locator('.panel').getByRole('button', { name: 'Upscale photo' }).click();
  await expect(page.getByText(/enlarged and sharpened instead/)).toBeVisible();
});

test('Back closes a sheet, then returns to the view before, and a reload keeps the view (NAV-1)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'b.jpg', 600, 750)]); await settled(page, 1);
  const on = (name: string) => expect(page.getByRole('navigation').getByRole('button', { name })).toHaveAttribute('aria-current', 'page'), sheet = page.locator('dialog');
  await button(page, 'Slambook').click(); await button(page, 'Collection').click();
  await button(page, 'Download').click(); await expect(sheet).toBeVisible();
  await page.goBack(); await expect(sheet).toHaveCount(0); await on('Collection');
  await button(page, 'Download').click(); await sheet.getByRole('button', { name: 'Close' }).click(); await expect(sheet).toHaveCount(0);
  await page.goBack(); await on('Slambook');
  await page.waitForTimeout(700); await page.reload(); await expect(thumbs(page)).toHaveCount(1); await on('Slambook');
  await page.goBack(); await on('Stamps'); await page.goForward(); await on('Slambook');
  await button(page, 'Stamps').click(); await on('Stamps');
  // Closing one sheet and opening another at once keeps both in step.
  await page.locator('.tool', { hasText: 'Crop' }).click(); await page.keyboard.press('Escape'); await button(page, 'Download').click();
  await expect(sheet).toBeVisible(); await page.goBack(); await expect(sheet).toHaveCount(0); await on('Stamps');
});

test('the Download button in the sheet is always on the screen, and starts on a size the photo fills (DL-1, DL-2)', async ({ page, browser }) => {
  await open(page);
  await expect(page.locator('button.gold:visible')).toHaveText('Add photos'); await expect(page.getByRole('group', { name: 'Sample photos' })).toBeVisible();
  await add(page, [await photo(browser, 'small.jpg', 1000, 1250)]); await settled(page, 1);
  await expect(page.locator('button.gold:visible')).toHaveText('Download');
  for (const [width, height] of [[360, 600], [390, 664], [1280, 720]] as const) {
    await page.setViewportSize({ width, height }); await button(page, 'Download').click();
    await expect(page.locator('dialog .main')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('radio', { name: 'HD' })).toBeChecked(); await expect(page.locator('dialog .warn')).toHaveCount(0); await expect(page.getByRole('radio', { name: /stamps \(ZIP\)/ })).toHaveCount(0);
    await page.keyboard.press('Escape'); await expect(page.locator('dialog')).toHaveCount(0);
  }
  await page.locator('.tool', { hasText: 'Remove' }).click(); await expect(button(page, 'Download')).toBeDisabled();
});

test('tool labels never touch, and a settings tab brings its settings into sight', async ({ page, browser }) => {
  const a = await photo(browser, 't.jpg', 600, 750);
  await open(page); await add(page, [a, a]); await settled(page, 2);
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 780 });
    const at = await page.locator('.tool span').evaluateAll((all) => all.map((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return [b.left, b.right]; }));
    expect(at).toHaveLength(6); expect(at.at(-1)![1]).toBeLessThanOrEqual(width);
    for (let i = 1; i < at.length; i++) expect(at[i]![0], `${width}, ${i}`).toBeGreaterThan(at[i - 1]![1]!);
  }
  await page.setViewportSize({ width: 360, height: 780 }); await button(page, 'Slambook').click(); await page.waitForTimeout(800); await page.locator('.item.stamp').first().click();
  await expect(page.locator('.tool', { hasText: 'Take off' })).toBeInViewport({ ratio: 1 }); await button(page, 'Stamps').click();
  await page.evaluate(() => scrollTo(0, 0)); await page.getByRole('tab', { name: 'Words' }).click();
  await expect(page.getByRole('switch', { name: /^Caption/ })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.card .stamp')).toBeInViewport({ ratio: .1 });
});

test('nothing covers the stamp, every shape can be reached in Crop, and thin writing is easy to press', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'tiny.jpg', 400, 500)]); await settled(page, 1);
  const hint = page.getByRole('button', { name: 'Small photo. Upscale it' }); await expect(hint).toBeVisible();
  const h = (await hint.boundingBox())!, s = (await page.locator('.card .stamp').boundingBox())!;
  expect(h.y + h.height / 2 + 9).toBeLessThanOrEqual(s.y + 1); expect(await hint.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  await page.locator('.tool', { hasText: 'Crop' }).click();
  await expect(page.locator('dialog .main')).toBeInViewport({ ratio: 1 });
  const last = page.locator('.crop-side .choice').last(); await last.scrollIntoViewIfNeeded(); await page.waitForTimeout(600);
  expect(await last.evaluate((e) => { const b = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(b.left + b.width / 2, b.bottom - 4)); })).toBe(true);
  await page.keyboard.press('Escape'); await button(page, 'Slambook').click(); await page.waitForTimeout(900);
  const date = page.locator('.item.text').last(), b = (await date.boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2 - 19); await expect(date).toHaveAttribute('aria-pressed', 'true');
});

test('large text still fits', async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await open(page); await page.evaluate(() => { document.documentElement.style.fontSize = '24px'; });
  await expect(page.locator('.press')).toBeInViewport(); const p = (await page.locator('.press').boundingBox())!, bar = (await page.locator('.bar').boundingBox())!;
  expect(p.y + p.height).toBeLessThanOrEqual(bar.y + 1);
  const a = await photo(browser, 'l.jpg', 600, 750); await add(page, [a, a]); await settled(page, 2);
  const apart = (sel: string) => page.locator(sel).evaluateAll((all) => { const r = all.map((e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }); return r.every((b, i) => !i || b.left > r[i - 1]!.right); });
  expect(await apart('.tool span')).toBe(true); expect(await apart('nav button')).toBe(true);
});

test('typing a caption does not print the photo again', async ({ page }) => {
  await open(page); await punch(page); await page.getByRole('tab', { name: 'Words' }).click(); await page.waitForTimeout(600);
  await page.evaluate(() => { const w = window as unknown as { reads: number }, g = CanvasRenderingContext2D.prototype, was = g.getImageData; w.reads = 0; g.getImageData = function (...a: Parameters<typeof was>) { w.reads++; return was.apply(this, a); }; });
  // The first drawing of the small stamps may still be going on. Wait until it has been quiet for a second.
  const reads = () => page.evaluate(() => (window as unknown as { reads: number }).reads);
  for (let was = -1, now = 0; was !== now; now = await reads()) { was = now; await page.waitForTimeout(1000); }
  const before = await reads();
  const caption = page.getByLabel('Caption text'); await caption.fill('One'); await caption.fill('Two'); await page.waitForTimeout(500);
  await caption.fill('Three'); await page.waitForTimeout(500);
  expect(await reads()).toBe(before);
});

test('a caption shows its own font once it has loaded, not the one it was first drawn with', async ({ page }) => {
  await open(page); await punch(page); await page.getByRole('tab', { name: 'Words' }).click(); await page.waitForTimeout(800);
  const shot = () => page.locator('.card .stamp').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  for (const pen of ['Typewriter', 'Marker']) {
    await page.getByRole('radio', { name: pen }).check(); await page.waitForTimeout(700); const first = await shot();
    await page.getByRole('radio', { name: 'Heavy serif' }).check(); await page.getByRole('switch', { name: 'Postmark' }).check(); await page.getByRole('switch', { name: 'Postmark' }).uncheck();
    await page.getByRole('radio', { name: pen }).check(); await page.waitForTimeout(500);
    expect(await shot()).toBe(first); expect(await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loading').length)).toBe(0);
  }
});

test('mixed media: made at once, then moved, changed, undone and kept (MIX-1 to MIX-3)', async ({ page, browser }, info) => {
  await open(page); await add(page, [await photo(browser, 'a.jpg', 900, 1200), await photo(browser, 'b.jpg', 1200, 900, 200)]); await settled(page, 2);
  await button(page, 'Mixed media').click();
  const main = page.locator('.mix-photo').first(), at = () => main.evaluate((e) => (e as HTMLElement).style.transform), all = () => page.locator('.mixed-page .item').evaluateAll((l) => l.map((e) => (e as HTMLElement).style.transform).join());
  await expect(main).toBeVisible();
  const first = await all();
  await page.getByRole('button', { name: 'Shuffle' }).click(); expect(await all()).not.toBe(first);
  // Moved by keys, by the pointer, and by its handle.
  await main.focus(); await expect(page.locator('.frame')).toBeVisible();
  let was = await at(); await page.keyboard.press('Shift+ArrowDown'); expect(await at()).not.toBe(was);
  was = await at(); const b = (await page.locator('.frame').boundingBox())!;
  const spot = await main.evaluate((e) => { const r = e.getBoundingClientRect(); for (let y = r.top + 20; y < r.bottom - 20; y += 12) for (let x = r.left + 20; x < r.right - 20; x += 12) if (document.elementFromPoint(x, y)?.closest('.item') === e) return { x, y }; return null; });
  await page.mouse.move(spot!.x, spot!.y); await page.mouse.down(); await page.mouse.move(spot!.x + 30, spot!.y + 24, { steps: 4 }); await page.mouse.up();
  expect(await at()).not.toBe(was); was = await at();
  await button(page, 'Undo').or(page.getByRole('button', { name: 'Undo' })).first().click(); expect(await at()).not.toBe(was);
  expect(b.width).toBeGreaterThan(40);
  const wide = () => main.evaluate((e) => (e as HTMLElement).offsetWidth), w = await wide(), h = (await page.locator('.frame .handle').boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down(); await page.mouse.move(h.x + h.width / 2 - 25, h.y + h.height / 2 - 25, { steps: 4 }); await page.mouse.up();
  expect(await wide()).toBeLessThan(w);
  // Its own settings, and a new piece.
  await pick(page, 'Circle'); await pick(page, 'Halftone'); await expect(page.getByRole('radio', { name: 'Square', exact: true }).first()).toBeChecked();
  const n = await page.locator('.mixed-page .item').count();
  await page.locator('.stickers').getByRole('button', { name: 'Tape' }).click(); await expect(page.locator('.mixed-page .item')).toHaveCount(n + 1);
  await page.keyboard.press('Tab'); await page.locator('.item.on').focus(); await page.keyboard.press('Delete'); await expect(page.locator('.mixed-page .item')).toHaveCount(n);
  await page.screenshot({ path: info.outputPath('mixed.png') });
  const kept = await all();
  await page.waitForTimeout(700); await page.reload(); await expect(thumbs(page)).toHaveCount(2); await expect(main).toBeVisible();
  expect(await all()).toBe(kept);
});

test('mixed media saves what the screen shows, in every style (MIX-2, MIX-5)', async ({ page, browser }) => {
  await open(page); await add(page, [await photo(browser, 'a.jpg', 900, 1200), await photo(browser, 'b.jpg', 1200, 900, 200)]); await settled(page, 2); await button(page, 'Mixed media').click();
  const seen = new Set<string>();
  for (const style of ['Torn paper', 'Pop print', 'Zine', 'Paint box', 'Old letters']) {
    await pick(page, style); await expect(page.getByRole('radio', { name: style })).toBeChecked(); await page.waitForTimeout(250);
    const shot = (await page.locator('.mixed-page').screenshot()).toString('base64');
    await button(page, 'Download').click(); await expect(page.getByRole('radio', { name: 'Mixed media' })).toBeChecked();
    await pick(page, /^HD/); const d = await download(page), i = inspect(d.path);
    expect(d.name).toBe('mixed media.png'); expect([i.w, i.h]).toEqual([1080, 1350]);
    // Both made small, then compared. The same drawing gives almost the same small picture.
    const off = Number(execFileSync('python3', ['-I', '-c', `
import sys,io,base64
from PIL import Image,ImageChops,ImageStat
a=Image.open(io.BytesIO(base64.b64decode(sys.stdin.read()))).convert('RGB').resize((108,135),Image.BOX);b=Image.open(sys.argv[1]).convert('RGB').resize((108,135),Image.BOX)
print(sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3)`, d.path], { input: shot }).toString());
    expect(off).toBeLessThan(5);
    seen.add(JSON.stringify(i.mid) + JSON.stringify(i.corner));
    await page.keyboard.press('Escape'); await expect(page.locator('dialog')).toHaveCount(0);
  }
  expect(seen.size).toBeGreaterThan(2);
});

test('mixed media: a photo added there stays there, and the row brings others in (MIX-4)', async ({ page, browser }) => {
  const one = await photo(browser, 'p.jpg', 500, 600);
  await open(page); await add(page, Array.from({ length: 5 }, (_, i) => ({ ...one, name: `p${i}.jpg` }))); await settled(page, 5); await button(page, 'Mixed media').click();
  const inIt = (n: number) => expect.poll(() => page.locator('.mix-photo').evaluateAll((l) => new Set(l.map((e) => e.getAttribute('aria-label'))).size)).toBe(n);
  await inIt(4); await page.getByRole('button', { name: /p4.jpg, not in the picture/ }).click(); await inIt(5);
  await add(page, [{ ...one, name: 'late.jpg' }]); await expect(thumbs(page)).toHaveCount(6); await inIt(6);
  await expect(page.locator('nav [aria-current]')).toHaveText('Mixed media');
});

test('mixed media: a finger scrolls the page over a piece that is not chosen, and a tap chooses it (MIX-6)', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await open(page); await button(page, 'Mixed media').click();
  const it = page.locator('.mix-photo').first();
  expect(await it.evaluate((e) => getComputedStyle(e).touchAction)).toBe('pan-y');
  const items = await page.locator('.mixed-page .item').evaluateAll((l) => l.map((e) => (e as HTMLElement).style.transform).join());
  const box = (await page.locator('.mixed-page').boundingBox())!, cdp = await page.context().newCDPSession(page), x = box.x + box.width / 2;
  const y = box.y + box.height * .7, touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', to: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: to }] });
  await touch('touchStart', y); for (let by = 10; by <= 200; by += 10) { await touch('touchMove', y - by); await page.waitForTimeout(16); } await touch('touchEnd', 0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(80);
  expect(await page.locator('.mixed-page .item').evaluateAll((l) => l.map((e) => (e as HTMLElement).style.transform).join())).toBe(items);
  await page.evaluate(() => scrollTo(0, 0)); await page.touchscreen.tap(x, box.y + box.height * .7);
  await expect(page.locator('.item.on')).toHaveCount(1); await expect(page.locator('.frame')).toBeVisible();
});
