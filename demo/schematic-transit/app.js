// Editorial schematic / topological transit diagram on Leaflet CRS.Simple.
// Inspired by Vignelli / Beck design grammar: strict 0/45/90° lines, subtle
// ambient water & park shapes to anchor orientation, line terminus badges,
// knockout crossings, and zero fake street grids or distance scale bars.

const LINES = {
  L1: {
    badge: '1', name: '1 号线 · 环湖线', color: '#1d5c8c',
    path: [[430, 100], [430, 270], [360, 340], [360, 620], [430, 690], [430, 880]],
    terms: [[430, 68], [430, 912]],
  },
  L2: {
    badge: '2', name: '2 号线 · 中轴线', color: '#c44a32',
    path: [[120, 340], [360, 340], [520, 340], [580, 400], [580, 808]],
    terms: [[90, 340], [580, 840]],
  },
  L3: {
    badge: '3', name: '3 号线 · 滨江线', color: '#1f7a63',
    path: [[180, 150], [180, 440], [360, 620], [480, 740], [630, 740]],
    terms: [[180, 118], [662, 740]],
  },
  L4: {
    badge: '4', name: '4 号线 · 环城线', color: '#7c5295',
    path: [[260, 200], [520, 200], [580, 260], [580, 400], [580, 600], [520, 660], [260, 660], [200, 600], [200, 260], [260, 200]],
    terms: [],
  },
};

const STATIONS = [
  // Line 1
  { id: 'S1', name: '西苑', pos: [430, 100], lines: ['L1'], dx: 0, dy: 16, align: 'center', major: true },
  { id: 'S2', name: '北门', pos: [430, 200], lines: ['L1', 'L4'], dx: -14, dy: -16, align: 'right', major: true },
  { id: 'S3', name: '植物园', pos: [430, 270], lines: ['L1'], dx: 0, dy: -21, align: 'center' },
  { id: 'S4', name: '中心广场', pos: [360, 340], lines: ['L1', 'L2'], dx: -14, dy: 4, align: 'right', major: true },
  { id: 'S5', name: '湖滨公园', pos: [360, 480], lines: ['L1'], dx: 0, dy: -21, align: 'center' },
  { id: 'S6', name: '东枢纽', pos: [360, 620], lines: ['L1', 'L3'], dx: -14, dy: -18, align: 'right', major: true },
  { id: 'S7', name: '空港城', pos: [430, 880], lines: ['L1'], dx: 0, dy: -22, align: 'center', major: true },
  // Line 2
  { id: 'S8', name: '南站', pos: [120, 340], lines: ['L2'], dx: 14, dy: 4, align: 'left', major: true },
  { id: 'S9', name: '科技园', pos: [200, 340], lines: ['L2', 'L4'], dx: -13, dy: -16, align: 'right', major: true },
  { id: 'S10', name: '文化宫', pos: [280, 340], lines: ['L2'], dx: -14, dy: 4, align: 'right' },
  { id: 'S11', name: '大学城', pos: [490, 340], lines: ['L2'], dx: -14, dy: 4, align: 'right' },
  { id: 'S12', name: '展览馆', pos: [580, 400], lines: ['L2', 'L4'], dx: 0, dy: -24, align: 'center', major: true },
  { id: 'S13', name: '大剧院', pos: [580, 560], lines: ['L2', 'L4'], dx: 0, dy: -23, align: 'center' },
  { id: 'S14', name: '湿地北', pos: [580, 740], lines: ['L2', 'L3'], dx: -14, dy: -18, align: 'right', major: true },
  // Line 3
  { id: 'S15', name: '旧码头', pos: [180, 150], lines: ['L3'], dx: 0, dy: 16, align: 'center', major: true },
  { id: 'S16', name: '书院路', pos: [180, 260], lines: ['L3'], dx: 0, dy: 16, align: 'center' },
  { id: 'S17', name: '江湾', pos: [260, 520], lines: ['L3'], dx: 14, dy: 6, align: 'left' },
  { id: 'S18', name: '金融城', pos: [260, 660], lines: ['L4'], dx: 14, dy: 4, align: 'left' },
  { id: 'S19', name: '新港东', pos: [480, 740], lines: ['L3'], dx: 14, dy: 4, align: 'left' },
  // Line 4 extras
  { id: 'S20', name: '体育馆', pos: [520, 200], lines: ['L4'], dx: -14, dy: 4, align: 'right' },
  { id: 'S21', name: '高新南', pos: [200, 600], lines: ['L4'], dx: 14, dy: 14, align: 'left' },
  { id: 'S22', name: '会展东', pos: [440, 660], lines: ['L4'], dx: -14, dy: 4, align: 'right' },
];

const BOUNDS = L.latLngBounds([55, 28], [690, 945]);
const map = L.map('map', {
  crs: L.CRS.Simple,
  minZoom: -1.5,
  maxZoom: 1.5,
  zoomSnap: 0.25,
  zoomControl: false,
  attributionControl: false,
});
L.control.zoom({ position: 'topright', zoomInTitle: '放大', zoomOutTitle: '缩小' }).addTo(map);
L.control.attribution({ prefix: '<a href="https://leafletjs.com/">Leaflet</a>' })
  .addTo(map)
  .addAttribution('示意拓扑 · 非按比例 · 合成线网示例');

const bgPane = map.createPane('schematicBg');
bgPane.style.zIndex = 350;
bgPane.style.pointerEvents = 'none';
const linePane = map.createPane('schematicLines');
linePane.style.zIndex = 410;
const labelPane = map.createPane('schematicLabels');
labelPane.style.zIndex = 450;
labelPane.style.pointerEvents = 'none';

// Stylized river ribbon bleeding beyond the viewport + chamfered park polygons.
L.polyline([[-140, 780], [220, 780], [340, 660], [340, 460], [450, 350], [920, 350]], {
  pane: 'schematicBg', color: '#d4e5ea', weight: 48, lineCap: 'butt', lineJoin: 'round', interactive: false,
}).addTo(map);
for (const poly of [
  [[473, 420], [527, 420], [545, 438], [545, 532], [527, 550], [473, 550], [455, 532], [455, 438]],
  [[248, 120], [302, 120], [320, 138], [320, 192], [302, 210], [248, 210], [230, 192], [230, 138]],
]) {
  L.polygon(poly, { pane: 'schematicBg', fillColor: '#dfead9', fillOpacity: 0.92, stroke: false, interactive: false }).addTo(map);
}
const waterName = L.DomUtil.create('span', 'water-name', labelPane);
waterName.textContent = '示意水系';

const activeLines = new Set(Object.keys(LINES));
const lineLayers = {};
const termBadges = [];
// Draw outer ring L4 first, then radial lines so primary routes cross cleanly with halos.
for (const id of ['L4', 'L3', 'L2', 'L1']) {
  const spec = LINES[id];
  const halo = L.polyline(spec.path, {
    pane: 'schematicLines', color: '#f4f2ec', weight: 13.5, lineCap: 'round', lineJoin: 'round', interactive: false,
  }).addTo(map);
  const core = L.polyline(spec.path, {
    pane: 'schematicLines', color: spec.color, weight: 8, lineCap: 'round', lineJoin: 'round', interactive: false,
  }).addTo(map);
  lineLayers[id] = { halo, core };
  for (const pos of spec.terms) {
    const el = L.DomUtil.create('span', 'term-badge', labelPane);
    el.textContent = spec.badge;
    el.style.background = spec.color;
    termBadges.push({ line: id, pos, el });
  }
}

let selectedId = null;
const stationEls = new Map();

function selectStation(station) {
  selectedId = station ? station.id : null;
  for (const [id, rec] of stationEls) rec.btn.setAttribute('aria-pressed', String(id === selectedId));
  const badges = document.getElementById('station-badges');
  const name = document.getElementById('station-name');
  const meta = document.getElementById('station-meta');
  badges.replaceChildren();
  if (!station) {
    name.textContent = '点击任意站点查看线路与换乘';
    meta.textContent = '采用 0°/45°/90° 拓扑折线与简化水系，不含比例尺。';
    positionLabels();
    return;
  }
  for (const id of station.lines) {
    const b = document.createElement('span');
    b.className = 'pill';
    b.style.setProperty('--c', LINES[id].color);
    b.textContent = LINES[id].badge;
    badges.append(b);
  }
  name.textContent = `${station.name}${station.lines.length > 1 ? ' · 换乘站' : ''}`;
  meta.textContent = `${station.lines.map(id => LINES[id].name).join(' / ')} · 示意拓扑位置，不用于导航`;
  positionLabels();
}

for (const station of STATIONS) {
  const hub = station.lines.length > 1;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'station-btn';
  btn.setAttribute('aria-label', `${station.name}（${station.lines.join('/')}）`);
  btn.setAttribute('aria-pressed', 'false');
  btn.style.setProperty('--node-color', LINES[station.lines[0]].color);
  btn.addEventListener('click', event => { event.stopPropagation(); selectStation(station); });
  L.DomEvent.disableClickPropagation(btn);

  const marker = L.marker(station.pos, {
    keyboard: false,
    icon: L.divIcon({ className: `station-node${hub ? ' hub' : ''}`, html: btn, iconSize: [26, 26] }),
  }).addTo(map);
  const label = L.DomUtil.create('span', `station-label${hub ? ' hub' : ''}`, labelPane);
  label.textContent = station.name;
  stationEls.set(station.id, { station, marker, btn, label });
}

function positionLabels() {
  const overview = map.getZoom() <= -0.75;
  const wPt = map.latLngToLayerPoint([310, 505]);
  waterName.style.left = `${wPt.x}px`;
  waterName.style.top = `${wPt.y}px`;
  waterName.style.visibility = overview ? 'hidden' : 'visible';
  for (const { pos, el } of termBadges) {
    const pt = map.latLngToLayerPoint(pos);
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y}px`;
  }
  for (const { station, label } of stationEls.values()) {
    const show = !overview || station.major || station.id === selectedId;
    label.style.visibility = show ? 'visible' : 'hidden';
    const pt = map.latLngToLayerPoint(station.pos);
    label.style.left = `${pt.x + station.dx}px`;
    label.style.top = `${pt.y + station.dy}px`;
    label.style.transform = station.align === 'right' ? 'translate(-100%, -50%)'
      : station.align === 'left' ? 'translate(0, -50%)' : 'translate(-50%, 0)';
  }
}

function applyFilters() {
  for (const [id, { halo, core }] of Object.entries(lineLayers)) {
    const on = activeLines.has(id);
    halo.setStyle({ opacity: on ? 1 : 0.14 });
    core.setStyle({ opacity: on ? 1 : 0.14 });
  }
  for (const { line, el } of termBadges) el.classList.toggle('dim', !activeLines.has(line));
  for (const { station, marker, label } of stationEls.values()) {
    const on = station.lines.some(id => activeLines.has(id));
    marker.getElement()?.classList.toggle('dim', !on);
    label.classList.toggle('dim', !on);
  }
}

for (const btn of document.querySelectorAll('.filters button[data-line]')) {
  btn.addEventListener('click', () => {
    const id = btn.dataset.line;
    if (activeLines.has(id) && activeLines.size > 1) activeLines.delete(id);
    else activeLines.add(id);
    for (const other of document.querySelectorAll('.filters button[data-line]')) {
      other.setAttribute('aria-pressed', String(activeLines.has(other.dataset.line)));
    }
    applyFilters();
  });
}

function resetView() {
  map.fitBounds(BOUNDS, { padding: [36, 48], animate: false });
  positionLabels();
}

document.getElementById('reset').addEventListener('click', () => { selectStation(null); resetView(); });
map.on('click', () => selectStation(null));
map.on('moveend zoomend resize', positionLabels);
document.addEventListener('keydown', e => { if (e.key === 'Escape') selectStation(null); });

resetView();
applyFilters();
const ready = document.querySelector('[data-testid="ready"]');
ready.hidden = true;
ready.dataset.state = 'ready';
