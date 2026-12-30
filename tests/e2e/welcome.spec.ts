import { expect, test } from '@playwright/test';

test('the landing page punches stamps, keeps to its width and leads to the app', async ({ page }) => {
  const bad: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); }); page.on('pageerror', (e) => bad.push(e.message));
  page.on('request', (r) => { if (!/^(http:\/\/localhost:4173|blob:|data:)/.test(r.url())) bad.push(r.url()); });
  await page.goto('/');
  const count = page.locator('#count'), press = page.locator('#press');
  await expect(page.locator('.bench .lever')).toBeVisible({ timeout: 15_000 }); await expect(press).toHaveText('Punch');
  // Every pocket holds a stamp from the start, and keeps one while its stamp is in hand.
  const blank = () => page.locator('.pages .row canvas').evaluateAll((l) => l.filter((e) => { const c = e as HTMLCanvasElement; return getComputedStyle(c).visibility !== 'visible' || getComputedStyle(c).opacity !== '1' || !c.getContext('2d')!.getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3]; }).length);
  await expect.poll(blank).toBe(0);
  // Letting go off the button punches nothing.
  const b = (await press.boundingBox())!; await page.mouse.move(b.x + 40, b.y + 20); await page.mouse.down(); await page.mouse.move(b.x + 40, b.y - 90); await page.mouse.up();
  await expect(press).toHaveText('Punch');
  await press.click(); await expect(count).toHaveText('Stamp of Beach sunset punched'); await expect(press).toHaveText('Next picture');
  // A press never waits: a second one during the punch finishes it.
  await press.click(); await expect(press).toHaveText('Punch'); await press.click(); await page.waitForTimeout(200); await press.click();
  await expect(count).toHaveText('Stamp of Fishing boat punched', { timeout: 1000 });
  for (let i = 0; i < 4; i++) { await press.click(); await expect(press).toHaveText('Punch'); await press.click(); await expect(press).toHaveText('Next picture'); }
  await expect(count).toHaveText('Stamp of Hibiscus punched');
  // Any stamp in the book can be picked up, by press or by key, and the one in hand goes back.
  const chai = page.getByRole('button', { name: 'Pick up the stamp of Cutting chai' }).first();
  await chai.click(); await expect(count).toHaveText('Stamp of Cutting chai picked up');
  await expect(page.getByRole('button', { name: 'Pick up the stamp of Hibiscus' })).toHaveCount(3);
  await page.locator('.pages .row').first().locator('button').first().focus();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
  await expect(count).toHaveText('Stamp of Fishing boat picked up');
  await expect(page.locator('.pages .out')).toHaveCount(1); await expect(page.locator('.ghost')).toHaveCount(0);
  await expect.poll(blank).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, summary, nav a, a.go, .pages button')].filter((e) => e.offsetParent && (e.offsetHeight < 44 || e.offsetWidth < 44)).map((e) => e.textContent))).toEqual([]);
  for (const id of ['how', 'questions']) await expect(page.locator(`#${id}`)).toHaveCount(1);
  await page.getByRole('link', { name: 'Make a stamp' }).first().click();
  await expect(page).toHaveURL(/\/app\/$/); await expect(page.locator('.thumb')).toHaveCount(6);
  expect(bad).toEqual([]);
});

test('the landing page draws a postcard in the colours chosen, without loading the pen network', async ({ page }) => {
  const asked: string[] = []; page.on('request', (r) => asked.push(r.url())); await page.goto('/');
  const mail = page.locator('#mail'), look = () => mail.locator('.final').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await expect(mail).toHaveAttribute('data-drawn', 'pop', { timeout: 15_000 }); await mail.scrollIntoViewIfNeeded(); await expect(mail).toHaveAttribute('data-phase', 'done', { timeout: 15_000 }); const pop = await look();
  await page.getByRole('button', { name: 'Two inks' }).press('Enter'); await expect(mail).toHaveAttribute('data-drawn', 'ink'); await expect(mail).toHaveAttribute('data-phase', 'done');
  await expect(page.getByRole('button', { name: 'Two inks' })).toHaveAttribute('aria-pressed', 'true'); expect(await look()).not.toBe(pop);
  // The chosen button stays readable under the pointer.
  const like = page.getByRole('button', { name: 'Like the photo' }); await like.click(); await expect(like).toHaveCSS('background-color', 'rgb(29, 43, 40)');
  expect(asked.filter((u) => u.includes('pen.bin'))).toEqual([]);
});

test('the landing page is whole with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/');
  await page.locator('#press').click(); await expect(page.locator('#count')).toHaveText('Stamp of Beach sunset punched');
  await expect(page.locator('#looks canvas')).toHaveCount(6);
  expect(await page.evaluate(() => [...document.querySelectorAll('.rise')].every((e) => getComputedStyle(e).opacity === '1'))).toBe(true);
});

test('the Punch button is on the first screen of every size', async ({ page }) => {
  for (const [width, height] of [[375, 667], [390, 844], [900, 700], [1280, 800], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height }); await page.goto('/');
    await expect(page.locator('.bench .lever')).toBeVisible({ timeout: 15_000 });
    const b = (await page.locator('#press').boundingBox())!; expect(b.y + b.height, `${width}`).toBeLessThanOrEqual(height);
  }
});

test('the landing page makes a collage, in the style chosen, and shuffles it', async ({ page }) => {
  await page.goto('/');
  const mix = page.locator('#mix'), look = () => mix.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await expect(mix).toHaveAttribute('data-drawn', 'torn 1', { timeout: 15_000 }); const seen = new Set([await look()]);
  await page.getByRole('button', { name: 'Zine' }).press('Enter'); await expect(mix).toHaveAttribute('data-drawn', 'zine 1'); seen.add(await look());
  await expect(page.getByRole('button', { name: 'Zine' })).toHaveAttribute('aria-pressed', 'true'); await expect(page.getByRole('button', { name: 'Torn paper' })).toHaveAttribute('aria-pressed', 'false');
  // Two quick presses end on the second one.
  const again = page.getByRole('button', { name: 'Shuffle' }); await again.click(); await again.click(); await expect(mix).toHaveAttribute('data-drawn', 'zine 3'); seen.add(await look());
  await expect(mix).toHaveAttribute('aria-label', /Zine style/); expect(seen.size).toBe(3);
});
