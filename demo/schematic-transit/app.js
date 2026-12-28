// Schematic / topological transit diagram built on Leaflet CRS.Simple.
// Deliberately omits real street grids, DEMs and distance scale bars:
// the reader's job is sequence and interchange clarity, not geography.

const LINES = {
  L1: {
    name: '1 号线 · 环湖线',
    color: '#1e6091',
    // Strict 0/45/90-degree schematic coordinates [y, x].
    path: [[480, 120], [480, 260], [400, 340], [400, 560], [400, 740], [480, 820]],
  },
  L2: {
    name: '2 号线 · 中轴线',
    color: '#c44d34',
    path: [[140, 260], [260, 260], [340, 340], [400, 340], [500, 340], [580, 420], [580, 700]],
  },
  L3: {
    name: '3 号线 · 滨江线',
    color: '#2d7d63',
    path: [[180, 140], [180, 480], [260, 560], [400, 560], [520, 680], [600, 680]],
  },
};

const STATIONS = [
  { id: 'S1', name: '西苑', pos: [480, 120], lines: ['L1'], dx: 0, dy: -22, align: 'center', major: true },
  { id: 'S2', name: '北门', pos: [480, 240], lines: ['L1'], dx: 0, dy: -22, align: 'center' },
  { id: 'S3', name: '中心广场', pos: [400, 340], lines: ['L1', 'L2'], dx: -14, dy: 4, align: 'right', major: true },
  { id: 'S4', name: '湖滨公园', pos: [400, 450], lines: ['L1'], dx: 0, dy: -22, align: 'center' },
  { id: 'S5', name: '东枢纽', pos: [400, 560], lines: ['L1', 'L3'], dx: -12, dy: -22, align: 'right', major: true },
  { id: 'S6', name: '空港城', pos: [480, 820], lines: ['L1'], dx: 0, dy: -22, align: 'center', major: true },

  { id: 'S7', name: '南站', pos: [140, 260], lines: ['L2'], dx: 12, dy: 4, align: 'left', major: true },
  { id: 'S8', name: '科技园', pos: [260, 260], lines: ['L2'], dx: -14, dy: 4, align: 'right' },
  { id: 'S9', name: '大学城', pos: [500, 340], lines: ['L2'], dx: -14, dy: 4, align: 'right' },
  { id: 'S10', name: '展览馆', pos: [580, 500], lines: ['L2'], dx: 0, dy: -22, align: 'center' },
  { id: 'S11', name: '湿地北', pos: [580, 680], lines: ['L2', 'L3'], dx: 14, dy: -16, align: 'left', major: true },

  { id: 'S12', name: '旧码头', pos: [180, 140], lines: ['L3'], dx: 0, dy: 16, align: 'center', major: true },
  { id: 'S13', name: '书院路', pos: [180, 360], lines: ['L3'], dx: 0, dy: 16, align: 'center' },
  { id: 'S14', name: '江湾', pos: [260, 560], lines: ['L3'], dx: 14, dy: 6, align: 'left' },
  { id: 'S15', name: '新港东', pos: [520, 680], lines: ['L3'], dx: 14, dy: 4, align: 'left' },
];

const BOUNDS = L.latLngBounds([60, 40], [660, 920]);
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
  .addAttribution('合成拓扑示意 · 非真实轨交数据 · 非按比例');

const linePane = map.createPane('schematicLines');
linePane.style.zIndex = 410;
const labelPane = map.createPane('schematicLabels');
labelPane.style.zIndex = 450;
labelPane.style.pointerEvents = 'none';

const activeLines = new Set(Object.keys(LINES));
const lineLayers = {};
for (const [id, spec] of Object.entries(LINES)) {
  const halo = L.polyline(spec.path, {
    pane: 'schematicLines', color: '#f6f5f0', weight: 13, lineCap: 'round', lineJoin: 'round', interactive: false,
  }).addTo(map);
  const core = L.polyline(spec.path, {
    pane: 'schematicLines', color: spec.color, weight: 8, lineCap: 'round', lineJoin: 'round', interactive: false,
  }).addTo(map);
  lineLayers[id] = { halo, core };
}

let selectedId = null;
const stationEls = new Map();

function selectStation(station) {
  selectedId = station ? station.id : null;
  for (const [id, rec] of stationEls) {
    rec.btn.setAttribute('aria-pressed', String(id === selectedId));
  }
  const name = document.getElementById('station-name');
  const meta = document.getElementById('station-meta');
  if (!station) {
    name.textContent = '点击任意站点查看线路';
    meta.textContent = '无真实街网与比例尺 · 仅表达连接与换乘顺序';
    positionLabels();
    return;
  }
  const labels = station.lines.map(id => LINES[id].name).join(' / ');
  name.textContent = `${station.name}${station.lines.length > 1 ? ' · 换乘站' : ''}`;
  meta.textContent = `${labels} · 示意拓扑位置，不用于实际导航`;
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
  btn.addEventListener('click', event => {
    event.stopPropagation();
    selectStation(station);
  });
  L.DomEvent.disableClickPropagation(btn);

  const marker = L.marker(station.pos, {
    keyboard: false,
    icon: L.divIcon({ className: `station-node${hub ? ' hub' : ''}`, html: btn, iconSize: [24, 24] }),
  }).addTo(map);

  const label = L.DomUtil.create('span', `station-label${hub ? ' hub' : ''}`, labelPane);
  label.textContent = station.name;
  stationEls.set(station.id, { station, marker, btn, label });
}

function positionLabels() {
  const overview = map.getZoom() <= -0.75;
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

document.getElementById('reset').addEventListener('click', () => {
  selectStation(null);
  resetView();
});
map.on('click', () => selectStation(null));
map.on('moveend zoomend resize', positionLabels);
document.addEventListener('keydown', e => { if (e.key === 'Escape') selectStation(null); });

resetView();
applyFilters();
const ready = document.querySelector('[data-testid="ready"]');
ready.hidden = true;
ready.dataset.state = 'ready';
