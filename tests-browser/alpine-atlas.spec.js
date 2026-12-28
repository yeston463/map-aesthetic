import { test, expect } from '@playwright/test';
import { startCaseServer } from '../cases/serve.mjs';

let server, url;
test.beforeAll(async () => { ({ server, url } = await startCaseServer()); });
test.afterAll(async () => {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
});

async function checkOverview(page, requiredNames = ['Interlaken', 'Brienzersee', 'Axalp', 'Faulhorn', 'Gumihorn']) {
  const labels = page.locator('.map-label');
  for (const name of requiredNames) {
    await expect(labels.filter({ hasText: new RegExp(`^${name}`) })).toBeVisible();
  }
  const issues = await page.evaluate(() => {
    const frame = document.querySelector('#map').getBoundingClientRect();
    const errors = [];
    const controls = [...document.querySelectorAll('.key, .leaflet-control')].map(el => el.getBoundingClientRect());
    const occupied = [...controls];
    for (const el of document.querySelectorAll('.map-label, .waypoint')) {
      if (getComputedStyle(el).visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.left < frame.left || r.top < frame.top || r.right > frame.right || r.bottom > frame.bottom) {
        errors.push(`clipped: ${el.title || el.textContent}`);
      }
      const label = el.matches('.map-label');
      if ((label ? occupied : controls).some(b => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top)) {
        errors.push(`overlap: ${el.title || el.textContent}`);
      }
      if (label) occupied.push(r);
    }
    return errors;
  });
  expect(issues).toEqual([]);
}

test('overview adapts from the full homepage extent to a phone in both orientations', async ({ page }) => {
  await page.setViewportSize({ width: 2048, height: 1349 });
  await page.goto(`${url}/demo/alpine-atlas/`);
  await expect(page.getByTestId('ready')).toHaveAttribute('data-state', 'ready');
  await checkOverview(page);
  for (const [width, height] of [[390, 844], [844, 390], [568, 320]]) {
    await page.setViewportSize({ width, height });
    await expect(async () => {
      const end = await page.locator('.waypoint.finish').boundingBox();
      expect(end.x).toBeGreaterThan(width * .6);
      await checkOverview(page);
    }).toPass({ timeout: 6000 });
  }
});

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`alpine atlas retains its stops and orientation across base changes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const failed = [];
    page.on('pageerror', err => failed.push(err.message));
    page.on('response', r => { if (r.status() >= 400 || !r.url().startsWith(url)) failed.push(r.url()); });
    await page.goto(`${url}/demo/alpine-atlas/`);
    await expect(page.getByTestId('ready')).toHaveAttribute('data-state', 'ready');
    await checkOverview(page);
    const pins = page.locator('.waypoint');
    await expect(pins).toHaveCount(9);
    const full = await pins.first().boundingBox();
    await pins.nth(5).click();
    await expect(page.locator('#name')).toContainText('Faulhorn');
    await page.getByRole('button', { name: '放大' }).click();
    const point = await pins.nth(5).boundingBox();
    const geometry = await page.locator('.route-core').getAttribute('d');
    await page.locator('button[data-mode=plain]').click();
    await expect(page.locator('img[src$="plain.webp"]')).toHaveCSS('opacity', '1');
    await expect(page.locator('.route-casing')).toHaveAttribute('stroke-opacity', '0');
    await checkSelected();
    await page.locator('button[data-mode=relief]').click();
    await expect(page.locator('img[src$="relief.webp"]')).toHaveCSS('opacity', '1');
    await expect(page.locator('.route-casing')).toHaveAttribute('stroke-opacity', '1');
    await checkSelected();
    async function checkSelected() {
      expect(await pins.nth(5).boundingBox()).toEqual(point);
      await expect(pins.nth(5)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.route-core')).toHaveAttribute('d', geometry);
      await expect(page.locator('.route-casing')).toHaveAttribute('d', geometry);
    }
    await page.getByRole('button', { name: '下一站' }).click();
    await expect(pins.nth(6)).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#reset').click();
    await expect(page.locator('.waypoint[aria-pressed=true]')).toHaveCount(0);
    expect(await pins.first().boundingBox()).toEqual(full);
    await pins.last().press('Enter');
    await expect(page.locator('#name')).toContainText('Axalp');
    await expect(page.getByRole('button', { name: '下一站' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await checkOverview(page);
    expect(failed).toEqual([]);
  });
}

test('fuji region keeps its route and orientation clear across desktop, phone and landscape', async ({ page }) => {
  const failed = [];
  page.on('pageerror', err => failed.push(err.message));
  page.on('response', r => { if (r.status() >= 400 || !r.url().startsWith(url)) failed.push(r.url()); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${url}/demo/alpine-atlas/?region=fuji`);
  await expect(page.getByTestId('ready')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#region')).toHaveValue('fuji');
  await expect(page.locator('.waypoint')).toHaveCount(7);
  await checkOverview(page, ['富士山', '本栖湖', '山中湖', '河口湖', '西湖', '精进湖']);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(async () => {
    await checkOverview(page, ['富士山', '本栖湖', '山中湖', '河口湖', '西湖', '精进湖']);
  }).toPass({ timeout: 6000 });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(async () => {
    await checkOverview(page, ['本栖湖', '山中湖']);
  }).toPass({ timeout: 6000 });
  await page.locator('button[data-mode=plain]').click();
  await page.locator('#region').selectOption('interlaken');
  await expect(page).toHaveURL(/region=interlaken/);
  await expect(page).toHaveURL(/base=plain/);
  await expect(page.getByTestId('ready')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('img[src$="plain.webp"]')).toHaveCSS('opacity', '1');
  expect(failed).toEqual([]);
});
