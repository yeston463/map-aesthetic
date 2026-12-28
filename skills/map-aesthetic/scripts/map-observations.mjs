// A single, read-only snapshot. Playwright serializes this function into the
// page, so keep its helpers inside it and return only plain report data.
export function inspectMap() {
  const hook = ['__mapAesthetic', '__demo', '__case'].find(key => window[key]);
  const api = hook ? window[hook] : {};
  const validBox = box => box && [box.left, box.top, box.right, box.bottom].every(Number.isFinite)
    && box.right > box.left && box.bottom > box.top;
  const shown = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const visible = el => shown(el) && validBox(el.getBoundingClientRect());
  const roots = [...document.querySelectorAll('.leaflet-container, .maplibregl-map, [data-map-root]')];
  const active = roots.filter(visible);
  const requested = api.map?.getContainer?.();
  const root = requested ?? (active.length === 1 ? active[0] : null);
  const engine = root instanceof Element && root.matches('.leaflet-container') ? 'leaflet'
    : root instanceof Element && root.matches('.maplibregl-map') ? 'maplibre-gl' : 'unknown';
  const info = { engine, hook: hook ?? null, zoom: api.map?.getZoom?.() ?? null };
  const results = {}, skips = {};
  const skip = (id, reason) => {
    results[id] = null;
    skips[id] = reason;
  };
  const leafletRules = ['opaque-fill', 'cursor-pointer', 'default-popup', 'pin-density'];
  const controlRules = ['attribution-present', 'attribution-legible', 'controls-reachable'];
  if ((requested && (!(requested instanceof Element) || !visible(requested))) || (!root && roots.length)) {
    const reason = !requested && active.length > 1 ? 'Multiple maps; expose map.getContainer()'
      : 'Map container is hidden or has no measurable area';
    for (const id of [...leafletRules, ...controlRules, 'annotation-overlap', 'annotation-outside',
      'popup-covers-feature', 'sheet-covers-selection', 'legend-correspondence']) skip(id, reason);
    return { info, results, skips };
  }
  const intersection = (a, b, tolerance = 0) => {
    const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return width > tolerance && height > tolerance ? width * height : 0;
  };

  function controls() {
    if (engine === 'unknown') {
      for (const id of controlRules) skip(id, 'No supported map container');
      return;
    }
    const gl = engine === 'maplibre-gl';
    // MapLibre can create an empty default control alongside a custom one.
    const credits = [...root.querySelectorAll(gl ? '.maplibregl-ctrl-attrib' : '.leaflet-control-attribution')]
      .map(el => el.querySelector('.maplibregl-ctrl-attrib-inner') ?? el)
      .filter(el => el.textContent.trim());
    const texts = credits.map(el => el.textContent.trim());
    const named = texts.some(text => text.replace(/Leaflet|MapLibre(?: GL JS)?/gi, '').replace(/[\s|·©]+/g, ''));
    results['attribution-present'] = named ? [] : [{ text: texts.join(' | ') || '(no attribution control)' }];
    const issues = [];
    let collapsed = false;
    for (const el of credits) {
      const toggle = el.closest('details:not([open])')?.querySelector('summary');
      if (toggle && visible(toggle)) { collapsed = true; continue; }
      if (!visible(el)) { issues.push({ what: 'hidden' }); continue; }
      let opacity = 1;
      for (let node = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
      if (opacity < 0.5) issues.push({ what: 'faded', opacity });
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 9) issues.push({ what: 'too small', fontSize: size });
    }
    if (!credits.length) skip('attribution-legible', 'No attribution text to measure');
    else if (collapsed && !issues.length) skip('attribution-legible', 'Open the compact attribution control');
    else results['attribution-legible'] = issues;

    const zoom = gl ? ['in', 'out'].map(dir => root.querySelector(`.maplibregl-ctrl-zoom-${dir}`))
      : root.querySelectorAll('.leaflet-control-zoom :is(a,button)');
    results['controls-reachable'] = ['in', 'out'].flatMap((direction, i) => {
      const el = zoom[i];
      if (!el || !visible(el)) return [{ what: 'missing or hidden zoom control', direction }];
      const { width, height } = el.getBoundingClientRect();
      return width < 28 || height < 28 ? [{ what: 'zoom control too small', width, height }] : [];
    });
  }

  function leaflet() {
    if (engine !== 'leaflet') {
      for (const id of leafletRules) skip(id, 'Requires Leaflet DOM');
      return;
    }
    // Keep every map-specific query scoped to the same selected map, including
    // on split-view pages. Pattern definitions are not additional polygons.
    const paths = [...root.querySelectorAll('.leaflet-districts-pane path, [data-map-thematic] path')]
      .filter(el => !el.closest('defs, pattern, marker, clipPath, mask') && shown(el));
    if (!paths.length) skip('opaque-fill', 'No observable thematic SVG paths');
    else results['opaque-fill'] = paths.flatMap(el => {
      const { fill, fillOpacity } = getComputedStyle(el);
      return fill !== 'none' && Number(fillOpacity) >= 0.99 ? [{ fill, fillOpacity }] : [];
    }).slice(0, 8);

    const interactive = [...root.querySelectorAll('.leaflet-interactive')].filter(shown);
    if (!interactive.length) skip('cursor-pointer', 'No interactive Leaflet DOM features');
    else results['cursor-pointer'] = interactive.flatMap(el => {
      const { cursor } = getComputedStyle(el);
      return cursor === 'pointer' ? [] : [{ tag: el.tagName.toLowerCase(), cursor,
        className: (el.getAttribute('class') || '').slice(0, 40) }];
    }).slice(0, 6);

    const wrappers = [...root.querySelectorAll('.leaflet-popup-content-wrapper')].filter(visible);
    if (!wrappers.length) skip('default-popup', 'No visible Leaflet popup wrapper');
    else results['default-popup'] = wrappers.flatMap(el => {
      const { borderRadius, boxShadow } = getComputedStyle(el);
      const heavy = /rgba\(0,\s*0,\s*0,\s*0\.5\)|rgb\(0,\s*0,\s*0\)/.test(boxShadow);
      return parseFloat(borderRadius) > 0 && !heavy ? [] : [{ borderRadius, boxShadow: boxShadow.slice(0, 60) }];
    });

    const frame = root.getBoundingClientRect();
    const pinCount = [...root.querySelectorAll('img.leaflet-marker-icon, .leaflet-marker-icon img')]
      .filter(el => visible(el) && intersection(frame, el.getBoundingClientRect())).length;
    results['pin-density'] = pinCount > 30 ? [{ pinCount }] : [];
  }

  function domLabels() {
    // A divIcon's width is a placement allowance. Measure the rendered text
    // instead, including nested spans, but not padding or an invisible tooltip.
    const selector = '[data-map-label], .map-label, .leaflet-tooltip';
    const labels = [];
    const range = document.createRange();
    for (const el of root?.querySelectorAll(selector) ?? []) {
      if (!visible(el) || el.parentElement.closest(selector)) continue;
      const nodes = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const rects = [];
      for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
        if (!node.textContent.trim() || !visible(node.parentElement)) continue;
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (validBox(rect)) rects.push(rect);
      }
      if (rects.length) labels.push({ text: el.textContent.trim(),
        left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)),
        top: Math.min(...rects.map(r => r.top)), bottom: Math.max(...rects.map(r => r.bottom)) });
    }
    return labels;
  }

  function labels() {
    const frame = api.mapBox?.() ?? root?.getBoundingClientRect();
    const supplied = api.labelBoxes?.();
    const labels = supplied ?? domLabels();
    info.labelSource = supplied == null ? 'dom-text' : 'labelBoxes';
    const boxes = Array.isArray(labels) && labels.map(box => {
      if (!box?.textBox) return box;
      const { left, right, top, bottom } = box.textBox;
      return { left, right, top, bottom, text: box.text, siteId: box.siteId };
    });
    const inView = Array.isArray(boxes) && boxes.every(validBox) && (frame == null || validBox(frame))
      ? boxes.filter(box => !validBox(frame) || intersection(box, frame)) : null;
    info.labelCount = inView?.length ?? 0;
    if (!inView?.length) {
      const reason = inView ? 'No in-view label boxes; canvas glyphs require project geometry'
        : frame != null && !validBox(frame) ? 'Invalid map frame' : 'Invalid label boxes';
      skip('annotation-overlap', reason);
      skip('annotation-outside', reason);
      return;
    }
    const name = (box, i) => box.text || box.siteId || `label ${i + 1}`;
    const pairs = [], outside = [];
    // Bound the detail payload independently from the count. Stop the sweep
    // on pathological stacks of coincident features and mark the lower bound.
    let overlaps = 0;
    const limit = 10000;
    inView.sort((a, b) => a.left - b.left);
    for (let i = 0; i < inView.length; i++) {
      const a = inView[i];
      if (validBox(frame) && (a.left < frame.left - 1 || a.right > frame.right + 1
        || a.top < frame.top - 1 || a.bottom > frame.bottom + 1)) outside.push({ text: name(a, i) });
      for (let j = i + 1; j < inView.length && inView[j].left < a.right - 1 && overlaps < limit; j++) {
        if (!intersection(a, inView[j], 1)) continue;
        overlaps++;
        if (pairs.length < 8) pairs.push({ a: name(a, i), b: name(inView[j], j) });
      }
    }
    info.overlapPairs = overlaps;
    info.overlapCapped = overlaps === limit;
    results['annotation-overlap'] = pairs;
    if (validBox(frame)) results['annotation-outside'] = outside.slice(0, 8);
    else skip('annotation-outside', 'No map frame in viewport coordinates');
  }

  function popup() {
    const rule = 'popup-covers-feature';
    const sheetRule = 'sheet-covers-selection';
    const frames = [...(root?.querySelectorAll('.leaflet-popup, .maplibregl-popup, [data-map-popup]') ?? [])].filter(visible);
    // The MapLibre outer flex box includes the triangular pointer and empty
    // space beside it. Only the rectangular content panel obscures the map.
    const panel = frames.length === 1 ? frames[0].querySelector('.maplibregl-popup-content') ?? frames[0] : null;
    const supplied = api.popupFrameBox?.();
    const frame = supplied ?? panel?.getBoundingClientRect();
    const selected = [...(root?.querySelectorAll('[data-map-marker][aria-selected="true"]') ?? [])].filter(visible);
    const target = selected.length === 1 ? selected[0] : null;
    const site = api.selected ? api.selected() : target?.dataset.mapMarker;
    const marker = site == null ? null : api.markerBox ? api.markerBox(site)
      : target?.dataset.mapMarker === String(site) ? target.getBoundingClientRect() : null;
    if (!validBox(frame) || !validBox(marker)) {
      const reason = !validBox(frame) ? 'Need one open popup frame' : 'No selected marker box in viewport coordinates';
      skip(rule, reason);
      return skip(sheetRule, reason);
    }
    info.selected = site;
    const area = intersection(frame, marker);
    results[rule] = area ? [{ overlapPx2: Math.round(area), site }] : [];

    // A popup can clear its anchor while both are under the bottom sheet.
    // Include the entire shell here, even the MapLibre pointer.
    const sheets = [...(root?.querySelectorAll('[data-map-sheet]') ?? [])].filter(visible);
    const sheet = api.sheetBox?.() ?? (sheets.length === 1 ? sheets[0].getBoundingClientRect() : null);
    if (!validBox(sheet)) return skip(sheetRule, 'Need one visible sheet box');
    const shell = supplied ?? frames[0].getBoundingClientRect();
    results[sheetRule] = [];
    for (const [target, box] of [['marker', marker], ['popup', shell]]) {
      const overlap = intersection(sheet, box);
      if (overlap) results[sheetRule].push({ site, target, overlapPx2: Math.round(overlap) });
    }
  }

  function legend() {
    const rule = 'legend-correspondence';
    const entries = api.legendColors?.() ?? [...(root?.querySelectorAll(
      '[data-map-legend] [data-color], [data-testid="legend"] [data-color]') ?? [])]
      .filter(visible)
      .map(el => ({ text: el.textContent.trim(), bound: el.dataset.color }));
    const bound = Array.isArray(entries) ? entries.filter(entry => entry?.bound) : [];
    info.legendBindings = bound.length;
    if (!bound.length) return skip(rule, 'No bound legend colors');

    // Normalize CSS colors without depending on a particular CSS serialization.
    const ctx = document.createElement('canvas').getContext('2d');
    const normalize = value => {
      if (typeof value !== 'string' || !/^(#|rgba?\(|hsla?\()/i.test(value) || !CSS.supports('color', value)) return null;
      ctx.fillStyle = value;
      return ctx.fillStyle === 'rgba(0, 0, 0, 0)' ? null : ctx.fillStyle;
    };
    const colors = new Set();
    const add = value => { const color = normalize(value); if (color) colors.add(color); };
    let incomplete = false;
    // Only inspect expression outputs. A category key or match condition can
    // itself look like a color. Never treat arbitrary expression strings as paint.
    function paint(value) {
      if (typeof value === 'string') {
        if (/^(#|rgba?\(|hsla?\()/i.test(value) && CSS.supports('color', value)) add(value);
        else if (value !== 'transparent') incomplete = true;
        return;
      }
      if (!Array.isArray(value)) { incomplete = true; return; }
      const [op] = value;
      if (['case', 'match', 'step', 'interpolate'].includes(op)) {
        const start = op === 'match' ? 3 : op === 'interpolate' ? 4 : 2;
        for (let i = start; i < value.length; i += 2) paint(value[i]);
        if (op === 'case' || op === 'match') paint(value.at(-1));
      } else if ((op === 'rgb' || op === 'rgba') && value.slice(1).every(Number.isFinite)) {
        add(`${op}(${value.slice(1).join(',')})`);
      } else incomplete = true;
    }
    if (api.mapColors) {
      info.palette = 'mapColors';
      const palette = api.mapColors();
      if (Array.isArray(palette)) palette.forEach(paint);
    } else if (engine === 'maplibre-gl' && api.map?.getStyle) {
      info.palette = 'style-paint';
      for (const layer of api.map.getStyle()?.layers ?? []) {
        if (layer.layout?.visibility === 'none' || !['fill', 'circle', 'line'].includes(layer.type)) continue;
        if (info.zoom != null && (info.zoom < layer.minzoom || info.zoom >= layer.maxzoom)) continue;
        for (const [key, value] of Object.entries(layer.paint ?? {})) if (key.endsWith('-color')) paint(value);
      }
    } else if (engine === 'leaflet') {
      info.palette = 'svg-dom';
      for (const el of root.querySelectorAll('svg path, pattern rect, .leaflet-marker-icon')) {
        if (!el.closest('pattern') && !shown(el)) continue;
        const style = getComputedStyle(el);
        if (el instanceof SVGElement) {
          if (Number(style.fillOpacity) > 0) add(style.fill);
          if (Number(style.strokeOpacity) > 0 && parseFloat(style.strokeWidth) > 0) add(style.stroke);
        }
        else { add(style.backgroundColor); if (parseFloat(style.borderTopWidth)) add(style.borderTopColor); }
      }
    }
    if (!colors.size) return skip(rule, 'No observable map palette');
    const comparable = bound.filter(entry => normalize(entry.bound));
    const unmatched = comparable.filter(entry => !colors.has(normalize(entry.bound)));
    if ((!unmatched.length && comparable.length < bound.length) || (unmatched.length && incomplete)) {
      return skip(rule, 'Cannot resolve all legend colors or dynamic paint expressions');
    }
    results[rule] = unmatched.slice(0, 8).map(entry => ({ text: entry.text, color: entry.bound }));
  }

  controls();
  leaflet();
  labels();
  popup();
  legend();
  return { info, results, skips };
}
