import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const pages = ['/', '/stay', '/estate'];
const isoIn = (days: number) => {
  const d = new Date(); d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

for (const path of pages) {
  test(`${path} loads cleanly, fits the screen, has one h1`, async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
    page.on('pageerror', (e) => problems.push(String(e)));
    page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
    page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !/^(data|blob):/.test(r.url())) problems.push(`outside request ${r.url()}`); });
    await page.goto(path);
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += 500) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(60); }
    await expect(page.locator('h1')).toHaveCount(1);
    for (const width of [page.viewportSize()!.width, 320]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
    expect(problems).toEqual([]);
  });

  test(`${path} passes accessibility checks`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
  });

  test(`${path} is complete with reduced motion and starts no 3D`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const js: string[] = [];
    page.on('request', (r) => r.resourceType() === 'script' && js.push(r.url()));
    await page.goto(path);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    expect(js.filter((u) => /three/i.test(u))).toEqual([]);
    const hidden = await page.$$eval('[data-rise]', (els) => els.filter((e) => getComputedStyle(e).opacity !== '1').length);
    expect(hidden).toBe(0);
  });
}

test('words are all there without JavaScript', async ({ browser }) => {
  const c = await browser.newContext({ javaScriptEnabled: false });
  const page = await c.newPage();
  for (const path of pages) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('[data-enquire]').first()).toHaveAttribute('href', /^https:\/\/wa\.me\/916282049364\?text=/);
  }
  await c.close();
});

test('internal links all lead somewhere', async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of pages) {
    await page.goto(path);
    for (const h of await page.$$eval('a[href^="/"]', (a) => a.map((x) => x.getAttribute('href')!))) seen.add(h);
  }
  for (const h of seen) {
    const [p, id] = h.split('#');
    const r = await request.get(p || '/');
    expect(r.status(), h).toBe(200);
    if (id) expect(await r.text(), h).toMatch(new RegExp(`id="?${id}["\\s>]`));
  }
});

test('an enquiry becomes a WhatsApp message', async ({ page }) => {
  await page.addInitScript(() => { (window as any).sent = []; window.open = ((u: string) => { (window as any).sent.push(u); return null; }) as any; });
  await page.goto('/stay');
  await page.locator('main [data-enquire]').first().click();
  const d = page.locator('#enquire');
  await expect(d).toBeVisible();
  const send = d.getByRole('button', { name: 'Write it on WhatsApp' });
  await send.click();
  await expect(d.getByRole('alert')).toHaveText('Choose the day you arrive.');
  await d.getByLabel('Arrive').fill(isoIn(10));
  await d.getByLabel('Leave').fill(isoIn(10));
  await send.click();
  await expect(d.getByRole('alert')).toContainText('must be after');
  await d.getByLabel('Leave').fill(isoIn(12));
  await d.getByRole('button', { name: 'One child more' }).click();
  await send.click();
  const [u] = await page.evaluate(() => (window as any).sent);
  const text = new URL(u).searchParams.get('text')!;
  expect(u).toContain('wa.me/916282049364');
  expect(text).toContain('(2 nights)');
  expect(text).toContain('2 adults, 1 child');
  await page.keyboard.press('Escape');
  await expect(d).toBeHidden();
});

test('"Ask about" preselects that stay', async ({ page }) => {
  await page.goto('/stay');
  const b = page.locator('main [data-enquire]:not([data-enquire=""]):visible').first();
  const name = await b.getAttribute('data-enquire');
  await b.click();
  await expect(page.locator('#enquire select[name=stay]')).toHaveValue(name!);
});

test('one enquiry button at a time beside the first photo', async ({ page }, info) => {
  await page.goto('/');
  const top = page.locator('header .plan');
  if (info.project.name === 'computer') {
    await expect(top).toBeHidden();
    await page.evaluate(() => scrollTo(0, innerHeight * 3));
    await expect(top).toBeVisible();
  } else {
    const bar = page.locator('[data-bar]');
    await expect(bar).not.toHaveClass(/show/);
    await page.evaluate(() => scrollTo(0, innerHeight * 3));
    await expect(bar).toHaveClass(/show/);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect(bar).not.toHaveClass(/show/);
  }
});

test('stay choices swap by keyboard', async ({ page }) => {
  await page.goto('/stay');
  const tabs = page.locator('#coffee [role=tab]');
  await tabs.first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#coffee #liberica .tell')).toBeVisible();
  await expect(page.locator('#coffee #heritage-estate-bungalow .tell')).toBeHidden();
});

test('day turns to night by keyboard', async ({ page }) => {
  await page.goto('/');
  const r = page.locator('main input[type=range]');
  await r.focus();
  const before = await r.inputValue();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect(await r.inputValue()).not.toBe(before);
});

test('the whole menu is on the page', async ({ page }) => {
  await page.goto('/estate');
  const text = await page.locator('#table').evaluate((e) => e.textContent ?? '');
  for (const dish of ['Nice Pathiri', 'Kanthari Chicken Alfham', 'Mutton Botti', 'Passion Fruit', 'Kadala Curry', 'Koonthal']) expect(text).toContain(dish);
});
