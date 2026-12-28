// Imagery / field inspection sample using a real Hangzhou West Lake raster
// rendered from Mapterhorn DEM + OpenFreeMap/OSM vectors. Original pixels stay
// strictly untinted and unfilled inside every ROI; callouts sit outside boxes.

const W = 896;
const H = 640;
// Leaflet CRS.Simple maps [y, x] with y increasing upward.
const toLatLng = ([x, y]) => [H - y, x];
const BOUNDS = L.latLngBounds([0, 0], [H, W]);

const ROIS = [
  {
    id: 'ROI-01',
    name: '西湖 · 小瀛洲岛岸线',
    color: '#ff9f43',
    status: '岸线核查',
    tag: '岛体',
    box: [[375, 266], [436, 266], [436, 326], [375, 326]],
    anchor: [436, 286],
    callout: [548, 250],
    note: '保持小瀛洲（三潭印月）原像元无染色，核对环岛水体与内湖岸线是否完整。',
  },
  {
    id: 'ROI-02',
    name: '北高峰—飞来峰山脊',
    color: '#5ec9e8',
    status: '高程核查',
    tag: '山脊',
    box: [[92, 212], [202, 212], [202, 344], [92, 344]],
    anchor: [164, 212],
    callout: [236, 166],
    note: '空心细框框出北高峰（313 m）至飞来峰（170 m）山谷过渡，不叠加遮罩。',
  },
  {
    id: 'ROI-03',
    name: '钱塘江主桥跨段',
    color: '#e6ecf0',
    status: '通道核查',
    tag: '跨江',
    dashed: '6 5',
    box: [[568, 426], [642, 426], [642, 530], [568, 530]],
    anchor: [605, 426],
    callout: [605, 382],
    note: '虚线框标记主干跨江通道与两岸衔接处，便于核查道路连续性与江面边界。',
  },
];

const map = L.map('map', {
  crs: L.CRS.Simple,
  minZoom: -1.5,
  maxZoom: 3,
  zoomSnap: 0.25,
  zoomControl: false,
  attributionControl: false,
});
L.control.zoom({ position: 'topright', zoomInTitle: '放大', zoomOutTitle: '缩小' }).addTo(map);
L.control.attribution({ prefix: '<a href="https://leafletjs.com/">Leaflet</a>' })
  .addTo(map)
  .addAttribution('Elevation via Mapterhorn · © OpenStreetMap contributors via OpenFreeMap · 原像素无染色');

const imageLayer = L.imageOverlay('./data/scene.webp', BOUNDS, { interactive: false });
const overlayGroup = L.layerGroup().addTo(map);
const calloutPane = map.createPane('roiCallouts');
calloutPane.style.zIndex = 460;
calloutPane.style.pointerEvents = 'none';

let overlayVisible = true;
let selectedId = null;
const records = new Map();
const listEl = document.getElementById('roi-list');
const detailEl = document.getElementById('roi-detail');

function renderCallouts() {
  for (const { roi, label } of records.values()) {
    const pt = map.latLngToLayerPoint(toLatLng(roi.callout));
    label.style.left = `${pt.x}px`;
    label.style.top = `${pt.y}px`;
    label.style.visibility = overlayVisible ? 'visible' : 'hidden';
    label.classList.toggle('selected', roi.id === selectedId);
  }
}

function selectRoi(id, focus = true) {
  selectedId = id;
  for (const { roi, poly, leader, btn } of records.values()) {
    const active = roi.id === id;
    btn.setAttribute('aria-pressed', String(active));
    poly.setStyle({ weight: active ? 3 : 2, color: active ? '#f0c24b' : roi.color });
    leader.setStyle({ opacity: active ? 1 : 0.85 });
  }
  const rec = records.get(id);
  if (!rec) {
    detailEl.textContent = '点击任意目标将核查框居中放大。框内严格不填充底色，标注引出框外，避免遮挡原始像素。';
  } else {
    detailEl.textContent = `${rec.roi.id} · ${rec.roi.name}（${rec.roi.status}）：${rec.roi.note}`;
    if (focus) {
      const targetBounds = L.latLngBounds(rec.roi.box.map(toLatLng)).extend(toLatLng(rec.roi.callout));
      const narrow = window.innerWidth <= 760;
      map.fitBounds(targetBounds, {
        paddingTopLeft: [narrow ? 56 : 90, narrow ? 50 : 72],
        paddingBottomRight: [narrow ? 88 : 175, narrow ? 50 : 72],
        maxZoom: narrow ? 0.5 : 1.5,
        animate: false,
      });
    }
  }
  renderCallouts();
}

for (const roi of ROIS) {
  const poly = L.polygon(roi.box.map(toLatLng), {
    fill: false,
    color: roi.color,
    weight: 2,
    dashArray: roi.dashed ?? null,
    interactive: true,
  }).addTo(overlayGroup);
  poly.on('click', event => { L.DomEvent.stopPropagation(event); selectRoi(roi.id, false); });

  const leader = L.polyline([toLatLng(roi.anchor), toLatLng(roi.callout)], {
    color: roi.color,
    weight: 1.5,
    interactive: false,
  }).addTo(overlayGroup);

  const label = L.DomUtil.create('span', 'callout-label', calloutPane);
  label.textContent = `${roi.id} ${roi.name}`;
  label.style.setProperty('--c', roi.color);

  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.roi = roi.id;
  btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = `<i style="--c:${roi.color}"></i><span>${roi.name}</span><small>${roi.tag}</small>`;
  btn.addEventListener('click', () => {
    if (!overlayVisible) setOverlay(true);
    selectRoi(roi.id, true);
  });
  li.append(btn);
  listEl.append(li);
  records.set(roi.id, { roi, poly, leader, label, btn });
}

function setOverlay(visible) {
  overlayVisible = visible;
  document.getElementById('toggle-overlay').setAttribute('aria-pressed', String(visible));
  if (visible) overlayGroup.addTo(map);
  else overlayGroup.remove();
  renderCallouts();
}

function resetView() {
  map.fitBounds(BOUNDS, { padding: window.innerWidth <= 760 ? [8, 8] : [14, 14], animate: false });
  renderCallouts();
}

document.getElementById('toggle-overlay').addEventListener('click', () => setOverlay(!overlayVisible));
document.getElementById('reset').addEventListener('click', () => { selectRoi(null, false); resetView(); });
map.on('click', () => selectRoi(null, false));
map.on('moveend zoomend resize', renderCallouts);
document.addEventListener('keydown', e => { if (e.key === 'Escape') selectRoi(null, false); });

imageLayer.once('load', () => {
  const cs = getComputedStyle(imageLayer.getElement());
  document.getElementById('fidelity').textContent = `filter: ${cs.filter} · opacity: ${cs.opacity}`;
  const ready = document.querySelector('[data-testid="ready"]');
  ready.hidden = true;
  ready.dataset.state = 'ready';
});
imageLayer.once('error', () => {
  const ready = document.querySelector('[data-testid="ready"]');
  ready.textContent = '图幅载入失败。';
  ready.dataset.state = 'error';
});
resetView();
imageLayer.addTo(map);
