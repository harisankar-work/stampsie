import { expect, test } from '@playwright/test';

test('the landing page punches stamps, keeps to its width and leads to the app', async ({ page }) => {
  const bad: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); }); page.on('pageerror', (e) => bad.push(e.message));
  page.on('request', (r) => { if (!/^(http:\/\/localhost:4173|blob:|data:)/.test(r.url())) bad.push(r.url()); });
  await page.goto('/');
  const count = page.locator('#count'), next = page.locator('#next');
  await expect(count).toHaveText('Stamp of Beach sunset punched', { timeout: 15_000 });
  // Presses do not wait for the puncher: each finishes the stamp before it.
  for (let i = 0; i < 5; i++) await next.click();
  await expect(count).toHaveText('Stamp of Hibiscus punched', { timeout: 15_000 });
  // An ink changes the page and the stamps with it.
  const seen = () => page.evaluate(() => [getComputedStyle(document.body).color, document.querySelector<HTMLCanvasElement>('#stamp')!.toDataURL().length]);
  const red = await seen(); await page.getByRole('radio', { name: 'Blue' }).check();
  await expect.poll(async () => (await seen())[1]).not.toBe(red[1]); expect((await seen())[0]).toBe('rgb(29, 63, 148)');
  // The slider works by key.
  const slide = page.getByRole('slider'); await slide.focus(); await page.keyboard.press('Home');
  await expect.poll(() => page.locator('#wipe').evaluate((e) => (e as HTMLElement).style.getPropertyValue('--at'))).toBe('0%');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, summary, nav a, a.go, #inks label')].filter((e) => e.offsetParent && (e.offsetHeight < 44 || e.offsetWidth < 44)).map((e) => e.textContent))).toEqual([]);
  for (const id of ['how', 'questions']) await expect(page.locator(`#${id}`)).toHaveCount(1);
  await page.getByRole('link', { name: 'Make your first stamp' }).first().click();
  await expect(page).toHaveURL(/\/app\/$/); await expect(page.locator('.thumb')).toHaveCount(6);
  expect(bad).toEqual([]);
});

test('the landing page is whole with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/');
  await expect(page.locator('#count')).toHaveText('Stamp of Beach sunset punched');
  await expect(page.locator('#looks canvas')).toHaveCount(6);
  expect(await page.evaluate(() => [...document.querySelectorAll('.rise')].every((e) => getComputedStyle(e).opacity === '1'))).toBe(true);
});
