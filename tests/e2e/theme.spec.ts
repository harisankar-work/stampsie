import { expect, test, type Page } from '@playwright/test';

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
const back = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const light = 'rgb(230, 235, 230)', night = { '/': 'rgb(23, 25, 31)', '/app/': 'rgb(24, 33, 31)' };

for (const path of ['/', '/app/'] as const) test(`${path} has a light and a dark look, and a button for them (THM-1)`, async ({ page }) => {
  await page.goto(path); const button = page.getByRole('button', { name: 'Dark mode' });
  expect(await back(page)).toBe(light); await expect(button).toHaveAttribute('aria-pressed', 'false');
  await page.emulateMedia({ colorScheme: 'dark' }); await expect.poll(() => back(page)).toBe(night[path]); await expect(button).toHaveAttribute('aria-pressed', 'true');
  await button.click(); expect(await back(page)).toBe(light); await page.reload(); expect(await back(page)).toBe(light);
  await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content', '#e6ebe6');
  // Pressing back to what the device shows follows the device again.
  await button.click(); expect(await theme(page)).toBe('dark'); expect(await page.evaluate(() => localStorage.getItem('daakbook-theme'))).toBeNull();
});

test('the choice is shared by both pages and is there before anything is drawn (THM-1)', async ({ page, context }) => {
  await page.goto('/'); const other = await context.newPage(); await other.goto('/app/');
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await expect.poll(() => theme(other)).toBe('dark'); await other.close();
  await page.addInitScript(() => { new MutationObserver((_, me) => { if (document.body) { (window as unknown as { first?: string }).first = document.documentElement.dataset.theme; me.disconnect(); } }).observe(document, { childList: true, subtree: true }); });
  await page.getByRole('link', { name: 'Make a stamp' }).first().click(); await expect(page.locator('.thumb')).toHaveCount(6);
  expect(await back(page)).toBe(night['/app/']); expect(await page.evaluate(() => (window as unknown as { first?: string }).first)).toBe('dark');
});

test('words can be read in both looks', async ({ page }) => {
  for (const path of ['/', '/app/']) for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' }); await page.goto(path); await page.waitForTimeout(1500);
    const weak = await page.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!, rgba = (v: string) => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
      const lum = (v: number[]) => { const [r, g, b] = v.map((n) => { const s = n / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }); return r! * .2126 + g! * .7152 + b! * .0722; };
      return [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => e.checkVisibility() && !e.closest(':disabled, noscript') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).flatMap((e) => {
        let b: HTMLElement | null = e; while (b && rgba(getComputedStyle(b).backgroundColor)[3]! < 255) b = b.parentElement;
        const x = lum(rgba(getComputedStyle(e).color)), y = lum(rgba(getComputedStyle(b ?? document.body).backgroundColor)), ratio = (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
        return ratio < 4.5 ? [`${e.textContent!.trim().slice(0, 30)} ${ratio.toFixed(2)}`] : [];
      });
    });
    expect(weak, `${path} ${colorScheme}`).toEqual([]);
  }
});

test('the landing header fits on narrow phones', async ({ page }) => {
  for (const width of [320, 360, 375, 390]) {
    await page.setViewportSize({ width, height: 667 }); await page.goto('/');
    for (const e of await page.locator('header > :is(a, button)').all()) { const b = (await e.boundingBox())!; expect(b.x + b.width, `${width}`).toBeLessThanOrEqual(width - 8); expect(b.height).toBeGreaterThanOrEqual(44); }
  }
});
