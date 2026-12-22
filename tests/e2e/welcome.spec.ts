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
  // Any stamp in the book can be picked up, by press or by key, and the one in hand goes back.
  const chai = page.getByRole('button', { name: 'Pick up the stamp of Cutting chai' }).first();
  await chai.click(); await expect(count).toHaveText('Stamp of Cutting chai picked up');
  await expect(page.getByRole('button', { name: 'Pick up the stamp of Hibiscus' })).toHaveCount(3);
  await page.locator('.pages .row').first().locator('button').first().focus();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
  await expect(count).toHaveText('Stamp of Fishing boat picked up');
  await expect(page.locator('.pages .out')).toHaveCount(1); await expect(page.locator('.ghost')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, summary, nav a, a.go, .pages button')].filter((e) => e.offsetParent && (e.offsetHeight < 44 || e.offsetWidth < 44)).map((e) => e.textContent))).toEqual([]);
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
