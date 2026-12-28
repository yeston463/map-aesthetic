// Nocturnal Hangzhou West Lake / Qiantang River monitoring atlas.
// All rasters, elevations, roads, water and cross-river corridor spans come
// strictly from real Mapterhorn DEM + OpenFreeMap / © OpenStreetMap contributors.
// Zero fake traffic, incidents, alerts or invented bridge names.

import { layoutMapLabels } from '../../skills/map-aesthetic/scripts/atlas-layout.mjs';

const get = sel => document.querySelector(sel);
const fetchJson = async name => {
  const res = await fetch(`./data/${name}`);
  if (!res.ok) throw new Error(`无法加载 ${name}`);
  return res.json();
};

const [meta, corridorsData, landmarksData] = await Promise.all([
  fetchJson('layer.json'),
  fetchJson('corridors.geojson'),
  fetchJson('landmarks.geojson'),
]);

const [west, south, east, north] = meta.bounds;
const DATA_BOUNDS = L.latLngBounds([south, west], [north, east]);
// Frame the core West Lake + Qiantang River corridor full-bleed inside the raster.
const INITIAL_BOUNDS = L.latLngBounds([30.155, 120.088], [30.282, 120.224]);
const mobile = matchMedia('(max-width: 820px)');

const map = L.map('map', {
  zoomControl: false,
  minZoom: 11,
  maxZoom: 15,
  zoomSnap: 0.25,
  zoomDelta: 0.5,
  maxBounds: DATA_BOUNDS,
  maxBoundsViscosity: 1.0,
  attributionControl: false,
});
L.control.zoom({ position: 'topleft', zoomInTitle: '放大', zoomOutTitle: '缩小' }).addTo(map);
L.control.scale({ position: 'bottomright', imperial: false, maxWidth: 96 }).addTo(map);
L.control.attribution({ position: 'bottomright', prefix: '<a href="https://leafletjs.com/">Leaflet</a>' })
  .addTo(map)
  .addAttribution('Elevation via Mapterhorn · © OpenStreetMap contributors via OpenFreeMap');

for (const [name, z] of Object.entries({ base: 200, corridors: 410, points: 430, labels: 470 })) {
  const pane = map.createPane(name);
  pane.style.zIndex = z;
  if (name === 'labels' || name === 'base') pane.style.pointerEvents = 'none';
}

let activeBase = 'relief';
let selectedId = null;
let userMoved = false;

const overlays = {
  relief: L.imageOverlay(`./data/${meta.relief}`, DATA_BOUNDS, { pane: 'base', interactive: false }),
  flat: L.imageOverlay(`./data/${meta.flat}`, DATA_BOUNDS, { pane: 'base', interactive: false }),
};

const corridorGroup = L.layerGroup().addTo(map);
const landmarkGroup = L.layerGroup().addTo(map);

const labelEntries = [];
function addLabel(latlng, text, cls, priority, gap = 6) {
  const span = document.createElement('span');
  span.textContent = text;
  const marker = L.marker(latlng, {
    pane: 'labels',
    interactive: false,
    keyboard: false,
    icon: L.divIcon({ className: `map-lbl ${cls}`, html: span, iconSize: [1, 1], iconAnchor: [0, 0] }),
  }).addTo(map);
  const entry = { marker, span, cls, priority, gap };
  labelEntries.push(entry);
  return entry;
}

const corridorRecords = new Map();
const corridorList = get('#corridor-list');
for (const feature of corridorsData.features) {
  const p = feature.properties;
  const latlngs = feature.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
  const mid = [p.mid[1], p.mid[0]];

  const casing = L.polyline(latlngs, {
    pane: 'corridors', color: '#061b26', weight: 9, opacity: 0.95, lineCap: 'round', lineJoin: 'round', interactive: false,
  }).addTo(corridorGroup);
  const core = L.polyline(latlngs, {
    pane: 'corridors', color: '#44d2eb', weight: 4, opacity: 0.98, lineCap: 'round', lineJoin: 'round', interactive: true,
  }).addTo(corridorGroup);
  const hit = L.circleMarker(mid, {
    pane: 'points', radius: 6, color: '#061b26', weight: 2, fillColor: '#44d2eb', fillOpacity: 1,
  }).addTo(corridorGroup);

  const popup = document.createElement('div');
  popup.innerHTML = `
    <span class="popup-tag">${p.id} · GEOMETRIC CROSSING</span>
    <strong class="popup-title">${p.title}</strong>
    <dl class="popup-grid">
      <dt>跨江跨度</dt><dd>${p.span_m.toLocaleString()} m</dd>
      <dt>主线方向</dt><dd>${p.bearing_deg}°</dd>
      <dt>平行车道段</dt><dd>${p.carriageway_segments} 条</dd>
      <dt>岸端高程</dt><dd>${p.ele_start_m} / ${p.ele_end_m} m</dd>
    </dl>
    <div class="popup-note">${p.source}</div>
  `;
  hit.bindPopup(popup, { maxWidth: 260, offset: [0, -8] });
  core.on('click', () => selectFeature(p.id, true));
  hit.on('click', () => selectFeature(p.id, false));

  const label = addLabel(mid, `${p.id} · ${p.span_m}m`, 'corridor', 100, 8);
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.id = p.id;
  btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = `
    <span class="cid">${p.id}</span>
    <span class="row-copy"><b>${p.title}</b><small>${p.bearing_deg}° · ${p.carriageway_segments} 段相交</small></span>
    <span class="row-val">${p.span_m.toLocaleString()}<small>m</small></span>
  `;
  btn.addEventListener('click', () => {
    if (!map.hasLayer(corridorGroup)) {
      map.addLayer(corridorGroup);
      get('[data-testid="toggle-corridors"]').setAttribute('aria-pressed', 'true');
    }
    selectFeature(p.id, true);
  });
  li.append(btn);
  corridorList.append(li);
  corridorRecords.set(p.id, { p, casing, core, hit, label, btn, bounds: core.getBounds() });
}

const landmarkRecords = new Map();
const landmarkList = get('#landmark-list');
const orderedLandmarks = landmarksData.features.slice().sort((a, b) => a.properties.tier - b.properties.tier);
for (const feature of orderedLandmarks) {
  const p = feature.properties;
  const [lon, lat] = feature.geometry.coordinates;
  const latlng = [lat, lon];
  const isAnchor = p.role === 'peak' || p.role === 'island';
  let dot = null;
  if (isAnchor) {
    dot = L.circleMarker(latlng, {
      pane: 'points',
      radius: p.tier === 1 ? 3.5 : 2.8,
      color: '#071119',
      weight: 1.5,
      fillColor: p.role === 'island' ? '#44d2eb' : '#d5e2eb',
      fillOpacity: 0.95,
    }).addTo(landmarkGroup);
  }
  const priority = p.role === 'water' || p.role === 'river' ? 92
    : p.role === 'island' ? (p.tier === 1 ? 82 : 68)
      : p.role === 'peak' ? (p.tier === 1 ? 78 : 54)
        : p.role === 'district' ? 60 : 40;
  const display = p.role === 'peak' && p.ele_m ? `${p.name} ${p.ele_m}m` : p.name;
  const label = addLabel(latlng, display, p.role, priority, 4);

  if (p.role !== 'river') {
    const id = `L-${p.name}`;
    const eleText = p.ele_m != null ? `${p.ele_m} m` : (p.dem_ele_m != null ? `≈${Math.round(p.dem_ele_m)} m` : '—');
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.id = id;
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = `
      <span class="ldot ${p.role}"></span>
      <span class="row-copy"><b>${p.name}</b><small>${p.ele_source ?? '区域定位'}</small></span>
      <span class="row-val">${eleText}</span>
    `;
    btn.addEventListener('click', () => {
      if (!map.hasLayer(landmarkGroup)) {
        map.addLayer(landmarkGroup);
        get('[data-testid="toggle-landmarks"]').setAttribute('aria-pressed', 'true');
      }
      selectFeature(id, true);
    });
    li.append(btn);
    landmarkList.append(li);
    landmarkRecords.set(id, { p, latlng, dot, label, btn });
  }
}

for (const el of document.querySelectorAll('[data-count="corridors"]')) el.textContent = String(corridorsData.features.length);
for (const el of document.querySelectorAll('[data-count="landmarks"]')) el.textContent = String(landmarksData.features.length);

function placeLabels() {
  const showCorr = map.hasLayer(corridorGroup);
  const showLand = map.hasLayer(landmarkGroup);
  const items = labelEntries
    .slice()
    .sort((a, b) => {
      const aSel = selectedId && (corridorRecords.get(selectedId)?.label === a || landmarkRecords.get(selectedId)?.label === a);
      const bSel = selectedId && (corridorRecords.get(selectedId)?.label === b || landmarkRecords.get(selectedId)?.label === b);
      return Number(Boolean(bSel)) - Number(Boolean(aSel)) || b.priority - a.priority;
    })
    .map(entry => ({
      element: entry.span,
      hidden: entry.cls.includes('corridor') ? !showCorr : !showLand,
      gap: entry.gap,
    }));

  // Single shared collision pass against UI cards, zoom controls, compass, legend and scale bar.
  layoutMapLabels(map.getContainer(), items, {
    obstacles: document.querySelectorAll('.compass, .map-legend, .leaflet-control-zoom, .leaflet-control-attribution, .leaflet-control-scale, .leaflet-popup'),
  });
}

function updateSelectionStyles() {
  for (const [id, rec] of corridorRecords) {
    const active = id === selectedId;
    rec.btn.setAttribute('aria-pressed', String(active));
    rec.core.setStyle({ color: active ? '#ffffff' : '#44d2eb', weight: active ? 5 : 4 });
    rec.hit.setStyle({ fillColor: active ? '#ffffff' : '#44d2eb', radius: active ? 7.5 : 6 });
    rec.label.marker.getElement()?.classList.toggle('active', active);
  }
  for (const [id, rec] of landmarkRecords) {
    const active = id === selectedId;
    rec.btn.setAttribute('aria-pressed', String(active));
    if (rec.dot) rec.dot.setStyle({ fillColor: active ? '#f0b84b' : (rec.p.role === 'island' ? '#44d2eb' : '#d5e2eb') });
  }
}

function selectFeature(id, pan = true) {
  selectedId = id;
  updateSelectionStyles();
  const corr = corridorRecords.get(id);
  const land = landmarkRecords.get(id);
  if (corr) {
    if (mobile.matches) setSheet(false);
    if (pan) {
      userMoved = true;
      map.fitBounds(corr.bounds.pad(0.65), { padding: [56, 56], maxZoom: 13.75, animate: false });
    }
    corr.hit.openPopup();
  } else if (land) {
    map.closePopup();
    if (mobile.matches) setSheet(false);
    if (pan) {
      userMoved = true;
      map.setView(land.latlng, Math.max(map.getZoom(), 13), { animate: false });
    }
  }
  requestAnimationFrame(placeLabels);
}

const sheetToggle = get('[data-testid="sheet-toggle"]');
function setSheet(expanded) {
  document.body.classList.toggle('sheet-collapsed', !expanded);
  sheetToggle.setAttribute('aria-expanded', String(expanded));
  sheetToggle.querySelector('.toggle-label').textContent = expanded ? '收起 −' : '展开 +';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    map.invalidateSize({ pan: false });
    placeLabels();
  }));
}
sheetToggle.addEventListener('click', () => setSheet(document.body.classList.contains('sheet-collapsed')));

function setBase(kind) {
  if (kind === activeBase && map.hasLayer(overlays[kind])) return;
  const old = overlays[activeBase];
  activeBase = kind;
  overlays[kind].addTo(map);
  if (old && map.hasLayer(old)) map.removeLayer(old);
  for (const btn of document.querySelectorAll('[data-base]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.base === kind));
  }
  get('.legend-head b').textContent = kind === 'relief' ? '夜间地形' : '夜间平面';
  get('.legend-head span').textContent = kind === 'relief' ? '40 m 等高线 · z12' : '平面矢量栅格 · z12';
}

for (const btn of document.querySelectorAll('[data-base]')) {
  btn.addEventListener('click', () => setBase(btn.dataset.base));
}
for (const [testid, group] of [['toggle-corridors', corridorGroup], ['toggle-landmarks', landmarkGroup]]) {
  const btn = get(`[data-testid="${testid}"]`);
  btn.addEventListener('click', () => {
    const show = !map.hasLayer(group);
    if (show) map.addLayer(group);
    else {
      map.removeLayer(group);
      if (group === corridorGroup) map.closePopup();
    }
    btn.setAttribute('aria-pressed', String(show));
    placeLabels();
  });
}

function fitOverview() {
  // Cover the container width/height so wide desktops and narrow phones never show black sidebars.
  const coverZoom = map.getBoundsZoom(DATA_BOUNDS, true);
  const targetCenter = mobile.matches ? [30.214, 120.148] : [30.216, 120.151];
  const minOverview = mobile.matches ? 12.0 : Math.max(coverZoom, 12.5);
  map.setView(targetCenter, Math.ceil(Math.max(coverZoom, minOverview) * 4) / 4, { animate: false });
  placeLabels();
}

get('#reset-view').addEventListener('click', () => {
  selectedId = null;
  userMoved = false;
  map.closePopup();
  updateSelectionStyles();
  fitOverview();
});
map.on('click', () => {
  selectedId = null;
  updateSelectionStyles();
  placeLabels();
});
map.getContainer().addEventListener('pointerdown', () => { userMoved = true; }, { passive: true });
map.getContainer().addEventListener('wheel', () => { userMoved = true; }, { passive: true });
map.on('moveend zoomend resize popupopen popupclose', placeLabels);
map.on('resize', () => { if (!userMoved && !selectedId) fitOverview(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    selectedId = null;
    map.closePopup();
    updateSelectionStyles();
    placeLabels();
  }
});

overlays.relief.once('load', () => {
  const ready = get('[data-testid="ready"]');
  ready.hidden = true;
  ready.dataset.state = 'ready';
  placeLabels();
});
overlays.relief.once('error', () => {
  const ready = get('[data-testid="ready"]');
  ready.textContent = '夜间底图加载失败。';
  ready.dataset.state = 'error';
});

fitOverview();
overlays.relief.addTo(map);
document.fonts.ready.then(placeLabels);

window.__nightOps = {
  map,
  base: () => activeBase,
  selected: () => selectedId,
  corridorCount: () => corridorsData.features.length,
  landmarkCount: () => landmarksData.features.length,
  placeLabels,
};
