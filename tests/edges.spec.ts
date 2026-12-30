import { test, expect } from '@playwright/test';

// Problems found by trying to break the site. Each stays fixed.
for (const path of ['/stay', '/estate']) {
  test(`${path} heading never slides under a clear header`, async ({ page }) => {
    await page.goto(path);
    for (let y = 0; y <= 700; y += 40) {
      await page.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y);
      // Judge what is drawn: the header reacts to a scroll in the same frame that shows it.
      const r = await page.evaluate(async () => {
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
        const t = document.querySelector('[data-top]')!, h = document.querySelector('h1')!.getBoundingClientRect();
        const b = t.getBoundingClientRect().bottom - 14;
        return { over: h.top < b && h.bottom > 0, solid: t.classList.contains('solid') };
      });
      if (r.over) expect(r.solid, `at ${y}px`).toBe(true);
    }
  });
}

test('enquiry panel fits a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/stay');
  await page.locator('main [data-enquire]').first().click();
  expect(await page.locator('#enquire').evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
});

test('menu closes when the screen turns wide', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/stay');
  await page.locator('.top .menu').click();
  await expect(page.locator('#sheet')).toBeVisible();
  await page.setViewportSize({ width: 1180, height: 820 });
  await expect(page.locator('#sheet')).toBeHidden();
});

test('enquiry panel survives a drag out of it, and the page behind holds still', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/stay');
  await page.locator('main [data-enquire]').first().click();
  const box = (await page.locator('[name=note]').boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 20);
  await page.mouse.down(); await page.mouse.move(200, 400, { steps: 6 }); await page.mouse.up();
  await expect(page.locator('#enquire')).toBeVisible();
  const y = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 600); await page.waitForTimeout(400);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.mouse.click(200, 400);
  await expect(page.locator('#enquire')).toBeHidden();
});

test('tabbing to the day and night slider brings its handle on screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  const before = page.locator('main a[href], main button, main input').filter({ visible: true });
  await page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>('main a[href], main button, main input')];
    all[all.findIndex((e) => e.matches('.range')) - 1].focus();
  });
  expect(await before.count()).toBeGreaterThan(0);
  await page.keyboard.press('Tab');
  await expect(page.locator('.range')).toBeFocused();
  await page.waitForTimeout(500);
  const g = (await page.locator('.grip').boundingBox())!;
  expect(g.y).toBeGreaterThan(80);
  expect(g.y + g.height).toBeLessThan(720);
});

test('Later pressed twice moves two photos and never drops focus', async ({ page }) => {
  await page.goto('/estate');
  const later = page.getByRole('button', { name: 'Later' });
  await later.scrollIntoViewIfNeeded();
  const stops = await page.locator('[data-strip]').evaluate((s) => { const i = [...s.querySelectorAll('li')]; return i.map((e) => Math.min(e.offsetLeft - i[0].offsetLeft, s.scrollWidth - s.clientWidth)); });
  await later.dblclick();
  await page.waitForTimeout(1500);
  expect(Math.abs((await page.locator('[data-strip]').evaluate((s) => s.scrollLeft)) - stops[2])).toBeLessThan(4);
  await later.focus();
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(500); }
  await expect(later).toBeFocused();
  await expect(later).toHaveAttribute('aria-disabled', 'true');
});

test('turning reduced motion off mid-visit still reaches the house', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await Promise.all([page.waitForEvent('load'), page.emulateMedia({ reducedMotion: 'no-preference' })]);
  await page.evaluate(() => { const d = document.querySelector<HTMLElement>('[data-descent]')!; scrollTo({ top: d.offsetHeight - innerHeight, behavior: 'instant' }); });
  await expect.poll(() => page.locator('.land').evaluate((e) => Number(getComputedStyle(e).opacity))).toBeGreaterThan(0.95);
});
