import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { startCaseServer } from '../cases/serve.mjs';
import { inspectMap } from '../skills/map-aesthetic/scripts/map-observations.mjs';

const checker = resolve(import.meta.dirname, '../skills/map-aesthetic/scripts/consistency.mjs');
const exec = promisify(execFile);
let browser, server, url;

before(async () => {
  ({ server, url } = await startCaseServer());
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
});

async function scan(path, width, ...args) {
  const { stdout } = await exec(process.execPath, [checker, url + path, '--json', '--widths', String(width), ...args],
    { timeout: 45000 }).catch(error => {
    if (error.code === 1 && error.stdout) return error;
    throw error;
  });
  const report = JSON.parse(stdout);
  const [state] = report.states;
  assert.ok(state.map, JSON.stringify(report.findings));
  assert.deepEqual(state.consoleErrors, []);
  for (const [id, results] of Object.entries(state.results)) {
    if (results === null) assert.ok(state.skips[id], `missing skip reason: ${id}`);
  }
  return state;
}

test('Leaflet mobile click: panel occlusion is independent of popup vs marker overlap', async () => {
  for (const variant of ['baseline', 'improved']) {
    const { map, results } = await scan(`/cases/leaflet-raster/?variant=${variant}`, 390,
      '--click', '[data-testid=site-sheet-S11]', '--after', '.leaflet-popup');
    assert.equal(map.engine, 'leaflet');
    assert.equal(map.selected, 'S11');
    assert.deepEqual(results['popup-covers-feature'], []);
    assert.deepEqual(results['reduced-motion'], [], 'the initial fade should have finished');
    if (variant === 'baseline') {
      assert.ok(map.overlapPairs > 0);
      assert.ok(results['annotation-overlap'].length > 0);
      assert.deepEqual(results['sheet-covers-selection'].map(item => item.target), ['marker', 'popup']);
      assert.equal(results['legend-correspondence'], null, 'the static legend has no bindings');
    } else {
      assert.ok(map.labelCount >= 2);
      assert.deepEqual(results['annotation-overlap'], []);
      assert.deepEqual(results['sheet-covers-selection'], []);
      assert.deepEqual(results['legend-correspondence'], []);
      assert.deepEqual(results['text-contrast'], []);
    }
  }
});

test('Leaflet desktop checks the open selection after fade-in, not just the permanent ready flag', async () => {
  const { map, results, skips } = await scan('/cases/leaflet-raster/?variant=improved', 1280,
    '--click', '[data-testid=site-S01]');
  assert.equal(map.selected, 'S01');
  assert.deepEqual(results['popup-covers-feature'], []);
  assert.match(skips['sheet-covers-selection'], /visible sheet/);
  assert.deepEqual(results['text-contrast'], []);
  assert.deepEqual(results['reduced-motion'], []);
});

test('DOM only: ignore padded icon collisions, detect text and clipping, skip unobservable targets', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(`<div class="leaflet-container" style="position:relative;width:300px;height:240px">
    <div class="map-label" style="position:absolute;left:5px;width:140px"><span>North</span></div>
    <div data-map-label style="position:absolute;left:90px;width:140px">South</div>
    <div class="leaflet-tooltip" style="opacity:0">Hidden</div>
    <div class="leaflet-popup" style="position:absolute;top:60px">Details</div>
    <div data-map-marker="42" style="position:absolute;top:60px">pin</div>
    <div data-map-sheet style="position:absolute;top:190px">Panel</div>
  </div>`);
  const before = await page.evaluate(inspectMap);
  assert.equal(before.info.hook, null);
  assert.equal(before.info.labelCount, 2);
  assert.deepEqual(before.results['annotation-overlap'], []);
  assert.equal(before.results['popup-covers-feature'], null);
  assert.match(before.skips['popup-covers-feature'], /selected marker/);
  await page.evaluate(() => {
    document.querySelector('[data-map-label]').style.left = '-4px';
    document.querySelector('[data-map-marker]').setAttribute('aria-selected', 'true');
  });
  const { results } = await page.evaluate(inspectMap);
  assert.deepEqual(results['annotation-overlap'], [{ a: 'South', b: 'North' }]);
  assert.deepEqual(results['annotation-outside'], [{ text: 'South' }]);
  assert.equal(results['popup-covers-feature'][0].site, '42');
  assert.deepEqual(results['sheet-covers-selection'], []);
});

test('MapLibre: desktop and mobile controls, projected selection, and reloaded palette', async t => {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    t.after(() => page.close());
    await page.goto(`${url}/cases/mapbox-style/`);
    const ready = page.locator('[data-testid=ready][data-state=ready]');
    await ready.waitFor();
    const initial = await page.evaluate(inspectMap);
    assert.equal(initial.info.engine, 'maplibre-gl');
    assert.equal(initial.info.palette, 'style-paint');
    assert.deepEqual(initial.results['legend-correspondence'], []);
    assert.equal(initial.results['annotation-overlap'], null);
    assert.match(initial.skips['annotation-overlap'], /canvas/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight
      && document.documentElement.scrollWidth <= innerWidth));
    // Standard controls must also be discoverable with no fixture hooks.
    const handle = await page.evaluateHandle(() => window.__case);
    await page.evaluate(() => { delete window.__case; });
    const dom = await page.evaluate(inspectMap);
    for (const rule of ['attribution-present', 'attribution-legible', 'controls-reachable']) {
      assert.deepEqual(dom.results[rule], [], rule);
    }
    assert.equal(dom.results['legend-correspondence'], null);
    await page.evaluate(api => { window.__case = api; }, handle);
    const position = await page.evaluate(() => window.__case.screenPoint('u0'));
    await page.getByTestId('map').click({ position });
    await page.locator('.maplibregl-popup-content').waitFor();
    await page.getByTestId('switch').click();
    await ready.waitFor();
    const night = await page.evaluate(inspectMap);
    assert.equal(night.info.selected, 'u0');
    assert.deepEqual(night.results['popup-covers-feature'], []);
    assert.deepEqual(night.results['legend-correspondence'], []);
    await page.locator('[data-testid=legend] li').first().evaluate(el => { el.dataset.color = '#010203'; });
    const drift = await page.evaluate(inspectMap);
    assert.equal(drift.results['legend-correspondence'][0].color, '#010203');
  }
});

test('MapLibre palette: ignore conditions, hidden and out-of-scale layers; skip unresolved outputs', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent(`<div class="maplibregl-map"><div data-map-legend>
    <span data-color="#abc">Absent</span><span data-color="#123456">Present</span></div></div>`);
  await page.evaluate(() => {
    const layers = [
      { type: 'circle', paint: { 'circle-color': ['match', ['get', 'cat'], '#abc', '#123456', '#fff'] } },
      { type: 'line', layout: { visibility: 'none' }, paint: { 'line-color': '#abc' } },
      { type: 'fill', minzoom: 11, paint: { 'fill-color': '#abc' } },
    ];
    window.__mapAesthetic = { map: { getStyle: () => ({ layers }), getZoom: () => 10 } };
  });
  const known = await page.evaluate(inspectMap);
  assert.deepEqual(known.results['legend-correspondence'], [{ text: 'Absent', color: '#abc' }]);
  await page.evaluate(() => {
    window.__mapAesthetic.map.getStyle().layers.push({ type: 'fill', paint: { 'fill-color': ['get', 'shade'] } });
  });
  const unknown = await page.evaluate(inspectMap);
  assert.equal(unknown.results['legend-correspondence'], null);
  assert.match(unknown.skips['legend-correspondence'], /dynamic/);
});
