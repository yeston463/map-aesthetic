import { readdirSync, readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { startCaseServer } from '../cases/serve.mjs';

let server;
let url;

test.beforeAll(async () => {
  ({ server, url } = await startCaseServer());
});

test.afterAll(async () => {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
});

// The top-level Vite demo is covered by demo.spec.js. Standalone examples
// use the static case server, so a working production build cannot cover them.
const examples = readdirSync(new URL('../demo/', import.meta.url), { recursive: true })
  .map(file => file.replaceAll('\\', '/'))
  .filter(file => file.endsWith('/index.html'))
  .sort();

for (const file of examples) {
  test(`standalone ${file} loads its map and local assets`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    await page.goto(`${url}/demo/${file}`);
    await expect(page.getByTestId('ready')).toHaveAttribute('data-state', 'ready');
    await expect(page.locator('.leaflet-container')).toBeVisible();
    await expect(page.locator('.leaflet-map-pane')).toHaveCSS('position', 'absolute');
    expect(errors).toEqual([]);
  });
}

const sceneData = new URL('../demo/street-atlas-scene/data/', import.meta.url);
const routes = JSON.parse(readFileSync(new URL('routes.geojson', sceneData), 'utf8')).features;
const slots = JSON.parse(readFileSync(new URL('slots.json', sceneData), 'utf8'));

for (const variant of ['a', 'b']) {
  test(`scene-${variant} changes map layers through the visible controls`, async ({ page }) => {
    await page.goto(`${url}/demo/street-atlas-scene/scene-${variant}/`);
    await expect(page.getByTestId('ready')).toHaveAttribute('data-state', 'ready');
    const layers = () => page.evaluate(() => {
      const result = { routes: [], routeCasing: [], zones: 0, zoneStroke: 0 };
      window.__sceneApp.map.eachLayer(layer => {
        if (!(layer instanceof L.Polyline)) return;
        const { pane } = layer.options;
        if (pane === 'zones' || pane === 'zoneStroke') result[pane]++;
        if (pane === 'routes' || pane === 'routeCasing') result[pane].push(layer.toGeoJSON(false).geometry);
      });
      return result;
    });
    const checkRoutes = (state, slot) => {
      const expected = slots[slot].routes.map(id => routes.find(f => f.properties.route_id === id).geometry);
      for (const lines of [state.routes, state.routeCasing]) {
        expect(lines).toHaveLength(expected.length);
        expect(lines).toEqual(expect.arrayContaining(expected));
      }
    };
    const early = await layers();
    checkRoutes(early, 'early');
    expect(early.zones).toBeGreaterThan(0);
    expect(early.zoneStroke).toBe(early.zones);
    await page.getByTestId('toggle-zones').click();
    expect(await layers()).toMatchObject({ zones: 0, zoneStroke: 0 });
    await page.getByRole('button', { name: '午班', exact: true }).click();
    checkRoutes(await layers(), 'mid');
    await page.getByTestId('toggle-routes').click();
    await page.getByRole('button', { name: '晚班', exact: true }).click();
    expect(await layers()).toMatchObject({ routes: [], routeCasing: [] });
    await expect(page.getByTestId('legend')).not.toContainText('R-');
    await page.getByTestId('toggle-routes').click();
    checkRoutes(await layers(), 'late');
    await expect(page.getByTestId('legend')).toContainText('R-03');
  });
}
