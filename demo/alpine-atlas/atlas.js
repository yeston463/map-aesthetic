import { placeAtlasLabels } from '../../skills/map-aesthetic/scripts/atlas-layout.mjs';

const get = selector => document.querySelector(selector);
const container = get('#map');
const key = get('.key');
const status = get('[role="status"]');

async function start() {
  const picker = get('#region');
  const url = new URL(location.href);
  picker.value = url.searchParams.get('region') === 'fuji' ? 'fuji' : 'interlaken';
  picker.onchange = () => {
    url.searchParams.set('region', picker.value);
    if (container.dataset.mode === 'plain') url.searchParams.set('base', 'plain');
    else url.searchParams.delete('base');
    location.assign(url);
  };
  // Browsers may restore the last form value when navigating back to a map.
  const id = picker.value;
  window.addEventListener('pageshow', () => { picker.value = id; });
  document.body.dataset.region = id;
  const title = picker.selectedOptions[0].textContent;
  document.title = `${title} · 山地路线图 | Map Aesthetic`;
  const { region, route, stops, names } = await (id === 'fuji' ? import('./fuji.js') : import('./geography.js'));
  get('#subtitle').textContent = region.subtitle;
  const journey = `${stops[0].name} → ${stops.at(-1).name}`;
  container.setAttribute('aria-label', `${title}：${journey} 示意路线，选择途经点查看位置`);
  const response = await fetch(`${region.data}layer.json`);
  if (!response.ok) throw new Error(`Layer manifest: ${response.status}`);
  const meta = await response.json();
  const [west, south, east, north] = meta.bounds;
  const bounds = L.latLngBounds([south, west], [north, east]);
  const map = L.map(container, {
    zoomControl: false, zoomSnap: 0, zoomDelta: .5, zoomAnimation: false,
    maxBounds: bounds, maxBoundsViscosity: 1, maxZoom: 14, attributionControl: false,
  });
  L.control.zoom({ position: 'topright', zoomInTitle: '放大', zoomOutTitle: '缩小' }).addTo(map);
  L.control.attribution({ prefix: '<a href="https://leafletjs.com/">Leaflet</a>' }).addTo(map)
    .addAttribution('<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · ' +
      '<a href="https://mapterhorn.com/attribution/">Mapterhorn</a> · ' + region.credit);
  L.control.scale({ position: 'bottomright', imperial: false }).addTo(map);

  function overview() {
    const { x: width, y: height } = map.getSize();
    const narrow = width < height;
    // Derive the coverage limit independently of the previous minimum zoom,
    // otherwise resizing a wide desktop map to mobile can clip both ends.
    const span = map.project(bounds.getSouthEast(), 0).subtract(map.project(bounds.getNorthWest(), 0));
    const floor = map.getScaleZoom(Math.max((width + 4) / span.x, (height + 4) / span.y), 0);
    map.setMinZoom(floor);
    const scale = Math.min(width / (narrow ? region.portraitWidth : region.width), height / region.height);
    const zoom = Math.max(floor, map.getScaleZoom(scale * meta.size[0] / span.x, 0));
    // Match the illustrated sheet on desktop, while keeping the route inside
    // the unobstructed vertical band on short or narrow viewports.
    const centre = map.project(narrow ? region.portrait : region.desktop, zoom);
    const routeBounds = L.latLngBounds(route);
    const top = map.project(routeBounds.getNorthEast(), zoom).y;
    const bottom = map.project(routeBounds.getSouthWest(), zoom).y;
    const topSafe = height < 460 && !narrow ? 66 : 28;
    const bottomSafe = narrow ? 92 : Math.min(70, height * .14);
    const topPad = Math.max(24, Math.min(topSafe, height - bottomSafe - (bottom - top)));
    centre.y = Math.max(centre.y, bottom - height/2 + bottomSafe);
    centre.y = Math.min(centre.y, top + height/2 - topPad);
    map.setView(map.unproject(centre, zoom), zoom, { animate: false });
  }
  overview();
  const bases = {};
  await Promise.all(['relief', 'plain'].map(mode => new Promise((resolve, reject) => {
    bases[mode] = L.imageOverlay(region.data + meta[mode], bounds, { opacity: mode === 'relief' ? 1 : 0 })
      .once('load', resolve).once('error', () => reject(new Error(meta[mode]))).addTo(map);
  })));

  const path = { lineCap: 'round', lineJoin: 'round', interactive: false, smoothFactor: 0 };
  const casing = L.polyline(route, { ...path, color: '#fffdf2', className: 'route-casing' }).addTo(map);
  const core = L.polyline(route, { ...path, className: 'route-core' }).addTo(map);
  const markers = stops.map(({ point, name }, i) => {
    const finish = i === stops.length - 1;
    const icon = L.divIcon({ className: `waypoint${finish ? ' finish' : ''}`, iconSize: [36, 36] });
    const marker = L.marker(point, { icon, title: `${i+1} · ${name}`, riseOnHover: true }).addTo(map);
    const node = marker.getElement();
    node.setAttribute('aria-label', marker.options.title);
    node.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        select(i);
      }
    });
    return marker.on('click', () => select(i));
  });

  const pane = map.createPane('atlasLabels');
  pane.classList.add('leaflet-zoom-hide');
  pane.style.pointerEvents = 'none';
  const labels = names.map(([text, anchor, kind, elevation, angle]) => {
    const node = L.DomUtil.create('span', `map-label ${kind}`, pane);
    node.textContent = kind === 'peak' ? `▲ ${text}` : text;
    if (elevation) L.DomUtil.create('small', '', node).textContent = `${elevation} m`;
    if (angle != null) node.style.setProperty('--angle', `${angle}deg`);
    return { node, anchor, kind, angle };
  });
  const project = point => map.latLngToContainerPoint(point);
  function layout() {
    const { x: width, y: height } = map.getSize();
    const mpp = map.distance(map.containerPointToLatLng([0, height/2]), map.containerPointToLatLng([100, height/2])) / 100;
    const stroke = Math.min(9, Math.max(3.5, 9 * meta.centreMetresPerPixel / mpp));
    const pin = Math.max(35, stroke * 8);
    container.style.setProperty('--pin-size', `${pin}px`);
    container.style.setProperty('--ring-size', `${Math.max(12, stroke * 3.2)}px`);
    const refined = container.dataset.mode === 'relief';
    casing.setStyle({ weight: stroke + Math.max(3, stroke * .88), opacity: refined ? 1 : 0 });
    core.setStyle({ weight: refined ? stroke : 3, color: getComputedStyle(container).getPropertyValue('--route').trim() });
    const origin = container.getBoundingClientRect();
    const obstacles = [...document.querySelectorAll('.leaflet-control, .key')].map(el => {
      const r = el.getBoundingClientRect();
      return { left: r.left-origin.left, right: r.right-origin.left, top: r.top-origin.top, bottom: r.bottom-origin.top };
    });
    markers.forEach((marker, i) => {
      const { x, y } = project(marker.getLatLng());
      const finish = i === markers.length - 1;
      const r = finish ? pin/2 + 5 : Math.max(14, stroke * 1.6 + 4);
      obstacles.push({ left: x-r, right: x+r, top: y-(finish ? pin * 1.3 + 4 : r), bottom: y+r });
    });
    const track = route.map(project);
    const segments = track.slice(1).map((p, i) => [track[i], p]);
    const candidates = labels.slice(0, mpp > 32 ? 23 : mpp > 16 ? 33 : labels.length).map(({ node, anchor, kind, angle }) => {
      const { width: w, height: h } = node.getBoundingClientRect();
      const label = { id: node, ...project(anchor), w, h };
      if (kind === 'peak') return label;
      if (kind === 'summit') {
        const gap = Math.max(14, 650 / mpp);
        return { ...label, offsets: [[0, gap+h/2], [w/2+gap, 0], [-w/2-gap, 0], [0, -gap-h/2]] };
      }
      if (kind === 'lake') {
        if (angle === 0) {
          const sign = anchor[0] < stops.at(-1).point[0] ? 1 : -1;
          const offsets = [0, .9, 1.7, 2.5].flatMap(step => [0, -.32, .32].map(dx => [dx*w, sign*step*h]));
          offsets.push([-.65*w, 0], [-.65*w, sign*.45*h], [.65*w, 0]);
          return { ...label, offsets };
        }
        // On small screens a pin label can touch a corner of the rotated
        // lake box. Slide only along the lake's mapped long axis.
        const slope = Math.tan(angle * Math.PI / 180);
        return { ...label, offsets: [0, -.12*w, .12*w].map(dx => [dx, slope * dx]) };
      }
      const v = h/2 + Math.max(23, stroke * 1.6 + 13), u = w/2 + 30;
      const offsets = [[0,-v], [0,v], [u,0], [-u,0], [w*.3,v], [-w*.3,-v], [w*.3,-v], [-w*.3,v]];
      if (kind === 'stop-name') offsets.reverse();
      if (anchor === stops[0].point) offsets.splice(1, 0, [w*.32, -v]);
      if (anchor === stops.at(-1).point) {
        const above = -h/2 - pin * 1.3 - 14;
        const below = h/2 + pin/2 + 13;
        const side = w/2 + pin/2 + 13;
        offsets.unshift([0, below], [w/2, below], [side, 0], [0, above], [-w*.4, above], [-side, -pin/2]);
      }
      if (kind === 'town' || kind === 'city') offsets.unshift([0,0]);
      return { ...label, offsets };
    });
    const placed = placeAtlasLabels(candidates, { width, height, obstacles, segments, padding: 6 });
    for (const { node } of labels) {
      const position = placed.get(node);
      node.style.visibility = position ? 'visible' : 'hidden';
      if (!position) continue;
      const p = map.containerPointToLayerPoint(position);
      node.style.left = `${p.x}px`;
      node.style.top = `${p.y}px`;
    }
  }

  let selected = -1;
  function revealSelected() {
    const stop = stops[selected];
    if (!stop) return;
    // Only reserve controls in the selected stop's column. The key moves
    // to the top on short screens, and the destination pin extends upward.
    const frame = container.getBoundingClientRect();
    const pin = selected === stops.length - 1 ? parseFloat(container.style.getPropertyValue('--pin-size')) : 0;
    const side = Math.max(26, pin/2 + 8);
    const x = Math.min(frame.right - side, Math.max(frame.left + side, frame.left + project(stop.point).x));
    let top = 0, bottom = 0;
    for (const element of document.querySelectorAll('.leaflet-control, .key')) {
      const r = element.getBoundingClientRect();
      if (!r.width || x + side <= r.left || x - side >= r.right) continue;
      if (r.top - frame.top < frame.bottom - r.bottom) top = Math.max(top, r.bottom - frame.top);
      else bottom = Math.max(bottom, frame.bottom - r.top);
    }
    map.panInside(stop.point, { paddingTopLeft: [side, top + Math.max(26, pin * 1.3 + 8)],
      paddingBottomRight: [side, bottom + 26], animate: false });
  }
  function select(i) {
    selected = i;
    markers.forEach((marker, index) => {
      marker.getElement().setAttribute('aria-pressed', String(i === index));
      marker.setZIndexOffset(i === index ? 1000 : 0);
    });
    const stop = stops[i];
    get('#name').textContent = stop ? `${i+1} / ${stops.length}  ·  ${stop.name}` : journey;
    get('#info').textContent = stop ? `${stop.point[0].toFixed(4)}° N · ${stop.point[1].toFixed(4)}° E` :
      `${stops.length} 个途经点 · 示意路线，非导航`;
    get('#clear').hidden = !stop;
    get('#prev').disabled = i === 0;
    get('#next').disabled = i === stops.length - 1;
    revealSelected();
    layout();
  }
  function switchMode(mode) {
    container.dataset.mode = mode;
    key.style.setProperty('--route', getComputedStyle(container).getPropertyValue('--route'));
    for (const button of document.querySelectorAll('button[data-mode]')) {
      const active = mode === button.dataset.mode;
      button.setAttribute('aria-pressed', String(active));
      bases[button.dataset.mode].setOpacity(active ? 1 : 0);
    }
    layout();
  }
  await document.fonts.ready;
  key.hidden = false;
  switchMode(url.searchParams.get('base') === 'plain' ? 'plain' : 'relief');
  select(-1);
  for (const button of document.querySelectorAll('button[data-mode]')) {
    button.onclick = () => switchMode(button.dataset.mode);
  }
  get('#prev').onclick = () => select(selected < 0 ? stops.length-1 : selected-1);
  get('#next').onclick = () => select(selected+1);
  get('#clear').onclick = () => select(-1);
  get('#reset').onclick = () => { select(-1); overview(); };
  map.on('moveend', layout).on('zoomend', revealSelected).on('resize', overview).on('click', () => select(-1));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') select(-1); });
  status.hidden = true;
  status.dataset.state = 'ready';
}

start().catch(error => {
  status.textContent = '地图载入失败，请刷新页面重试。';
  status.dataset.state = 'error';
  console.error(error);
});
