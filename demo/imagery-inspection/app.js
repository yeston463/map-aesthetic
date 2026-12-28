// Imagery / field inspection sample: original pixels stay strictly untinted
// and unfilled inside every ROI. Annotations sit outside the inspected box.

const W = 1024;
const H = 768;
// Leaflet CRS.Simple maps [y, x] with y increasing upward.
const toLatLng = ([x, y]) => [H - y, x];
const BOUNDS = L.latLngBounds([0, 0], [H, W]);

const ROIS = [
  {
    id: 'ROI-01',
    name: '疑似河岸侵蚀',
    color: '#ff9f43',
    status: '待复核',
    confidence: '0.82',
    box: [[445, 222], [515, 222], [515, 304], [445, 304]],
    anchor: [480, 222],
    callout: [480, 170],
    note: '保持原像元不做伪彩渲染，便于核对岸线裸土与水面边界。',
  },
  {
    id: 'ROI-02',
    name: '园区围挡核查',
    color: '#5ec9e8',
    status: '可见',
    confidence: '0.94',
    box: [[650, 280], [842, 280], [842, 422], [650, 422]],
    anchor: [746, 280],
    callout: [746, 228],
    note: '矩形空心细线仅框出核查边界，内部屋顶与地面阴影完全保留。',
  },
  {
    id: 'ROI-03',
    name: '云层遮蔽区',
    color: '#e6ecf0',
    status: '掩膜缺失',
    confidence: '遮蔽',
    dashed: '6 5',
    box: [[120, 240], [312, 240], [312, 372], [120, 372]],
    anchor: [216, 240],
    callout: [216, 186],
    note: '缺失/遮蔽区域单独用虚线框标注，不与正常地物混淆。',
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
  .addAttribution('合成示例影像（非真实地物） · 2.0 m/px · 原像素无染色');

const imageLayer = L.imageOverlay('./data/scene.png', BOUNDS, { interactive: false });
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
    leader.setStyle({ opacity: active ? 1 : 0.8 });
  }
  const rec = records.get(id);
  if (!rec) {
    detailEl.textContent = '选择目标可将核查框居中放大。框内不填充底色，标注引出框外，避免遮盖原始像素。';
  } else {
    detailEl.textContent = `${rec.roi.id} · ${rec.roi.name}（${rec.roi.status}）：${rec.roi.note}`;
    if (focus) {
      map.fitBounds(rec.poly.getBounds(), { padding: [90, 90], maxZoom: window.innerWidth <= 760 ? 0.5 : 1.5, animate: false });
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
  btn.innerHTML = `<i style="--c:${roi.color}"></i><span>${roi.name}</span><small>${roi.confidence}</small>`;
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
  map.fitBounds(BOUNDS, { padding: [18, 18], animate: false });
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
  ready.textContent = '影像载入失败。';
  ready.dataset.state = 'error';
});
resetView();
imageLayer.addTo(map);
