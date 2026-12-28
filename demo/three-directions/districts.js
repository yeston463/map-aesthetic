import { layoutMapLabels } from '../../skills/map-aesthetic/scripts/atlas-layout.mjs';

// These six fixture polygons are rectangles. Their bounds centres are valid
// label anchors here; real concave polygons need verified interior points.
export function createDistrictComparison(map, layers, mean, mobile, closeSheet) {
  const panel = document.querySelector('.district-panel');
  const list = panel.querySelector('ul');
  const summary = panel.querySelector('p');
  const outline = L.polyline([], { pane: 'selection', interactive: false, weight: 4 });
  let active = false;
  let selected = null;
  const records = layers.map(layer => {
    const { district_id: id, district, value } = layer.feature;
    const element = document.createElement('span');
    element.dataset.district = id;
    const number = document.createElement('strong');
    element.append(district, number);
    const marker = L.marker(layer.getBounds().getCenter(), {
      pane: 'labels', interactive: false, keyboard: false,
      icon: L.divIcon({ className: 'district-name', html: element, iconSize: [0, 0], iconAnchor: [0, 0] }),
    });
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.district = id;
    const swatch = document.createElement('i');
    const amount = document.createElement('b');
    button.append(swatch, district, amount);
    row.append(button);
    list.append(row);
    layer.on('click', () => { if (active) select(id); });
    button.addEventListener('click', () => {
      if (mobile.matches) closeSheet();
      if (!map.getBounds().pad(-.12).contains(marker.getLatLng())) map.panTo(marker.getLatLng(), { animate: false });
      select(id);
    });
    return { layer, marker, id, value, element, number, button, amount, swatch };
  });

  function select(id) {
    selected = id;
    outline.remove();
    for (const record of records) {
      const chosen = record.id === id;
      record.button.setAttribute('aria-pressed', String(chosen));
      record.element.classList.toggle('chosen', chosen);
      if (active && chosen) outline.setLatLngs(record.layer.getLatLngs()[0].concat([record.layer.getLatLngs()[0][0]])).addTo(map);
    }
    if (active) {
      const current = records.find(record => record.id === id);
      document.querySelector('[data-testid="selection-readout"]').textContent = id ?? '无';
      document.querySelector('[data-testid="sheet-toggle"]').textContent = current
        ? `${current.layer.feature.district} · ${current.amount.textContent}` : '片区明细';
      place();
    }
  }

  function dock() {
    const target = document.querySelector(mobile.matches ? '.sheet-body' : '.panel');
    if (panel.parentElement !== target) target.prepend(panel);
  }
  mobile.addEventListener('change', dock);
  dock();

  function update(enabled, style, measure) {
    active = enabled;
    panel.hidden = !active;
    const relative = measure === 'deviation';
    const { missing } = style.districts;
    const unit = style.hud.legend.unit;
    summary.textContent = `有数据片区均值 ${mean} ${unit} · ${records.filter(r => r.value == null).length} 个片区未统计`;
    outline.setStyle({ color: style.site.selected.strokeColor });
    for (const { marker, value, layer, number, amount, swatch, button } of records) {
      if (!active) { marker.remove(); continue; }
      const delta = value == null ? null : (value - mean) * 100 / mean;
      const text = value == null ? missing.label : relative ? `${delta > 0 ? '+' : ''}${delta.toFixed(1)}%` : String(value);
      number.textContent = text;
      amount.textContent = value == null || relative ? text : `${text} ${unit}`;
      button.title = value == null ? missing.label : `${value} ${unit} · 相对均值 ${delta.toFixed(1)}%`;
      swatch.classList.toggle('missing-swatch', value == null);
      swatch.classList.toggle('cross-hatch', value == null && missing.pattern === 'cross-hatch');
      swatch.style.backgroundColor = value == null ? missing.fillColor : layer.options.fillColor;
      swatch.style.setProperty('--swatch-hatch', missing.hatchColor);
      if (!map.hasLayer(marker)) marker.addTo(map);
    }
    select(selected);
  }

  function place() {
    const labels = records.map(({ element, layer }) => {
      const box = layer.getElement().getBoundingClientRect();
      return { element, hidden: element.offsetWidth + 6 > box.width || element.offsetHeight + 6 > box.height };
    });
    return layoutMapLabels(map.getContainer(), labels, {
      obstacles: document.querySelectorAll('.leaflet-control, .hud-legend, .hud-compass'),
    });
  }
  return { update, place };
}
