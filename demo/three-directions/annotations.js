import { layoutMapLabels } from '../../skills/map-aesthetic/scripts/atlas-layout.mjs';

// Prefer the supplied label anchors to the mean of a polygon's vertices.
// Only the known, nearby place/station aliases in this fixture are merged.
export function createAnnotations(map, data, siteRank) {
  const annotations = [];
  const rivers = new Set(data.context.features.map(f => f.properties.water).filter(Boolean));
  function add(feature, spec) {
    const element = document.createElement('span');
    const marker = L.marker(L.GeoJSON.coordsToLatLng(feature.geometry.coordinates), {
      pane: 'labels', interactive: false, keyboard: false,
      icon: L.divIcon({ className: 'anno-icon', html: element, iconSize: [0, 0], iconAnchor: [0, 0] }),
    });
    marker.annotation = { ...spec, element };
    annotations.push(marker);
  }
  for (const feature of data.labels.features) {
    const { site_id, name, tier } = feature.properties;
    if (site_id) continue;
    const cls = rivers.has(name) ? 'water' : tier === 0 ? 'area' : 'street';
    const [x, y] = feature.geometry.coordinates;
    const alias = cls === 'street' && data.sites.features.find(site => {
      const [sx, sy] = site.geometry.coordinates;
      return site.properties.name.startsWith(name) && Math.hypot(sx - x, sy - y) < .0012;
    });
    add(feature, { cls, tier, text: name, alias: alias ? alias.properties.site_id : undefined });
  }
  for (const feature of data.sites.features) {
    const p = feature.properties;
    add(feature, { cls: 'site', fullText: p.name, text: p.name, siteId: p.site_id,
      rank: siteRank.get(p.site_id), throughput: p.throughput, status: p.status });
  }
  return { map, annotations };
}

export function placeAnnotations({ map, annotations }, policy, context) {
  const visible = [];
  for (const marker of annotations) {
    const spec = marker.annotation;
    const rule = policy.classes[spec.cls];
    if (!context.layers[`anno-${spec.cls}`] || (spec.siteId && !context.layers.sites)
        || !rule?.visible(spec, context)) {
      marker.remove();
      continue;
    }
    const { element } = spec;
    element.textContent = rule.text?.(spec, context) ?? spec.text;
    element.title = spec.text;
    element.className = `anno anno-${spec.cls} ${rule.className?.(spec, context) ?? ''}`;
    if (spec.siteId) element.dataset.site = spec.siteId;
    const r = rule.haloWidthPx;
    const halo = [[0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, -r]];
    Object.assign(element.style, {
      fontSize: `${rule.sizePx}px`, color: rule.color, fontWeight: rule.weight ?? 400,
      letterSpacing: rule.letterSpacing ?? '0em', fontFamily: rule.fontFamily ?? '',
      opacity: rule.opacity ?? 1,
      textShadow: r ? halo.map(([x, y]) => `${x}px ${y}px 0 ${rule.haloColor}`).join(', ') : 'none',
    });
    if (!map.hasLayer(marker)) marker.addTo(map);
    visible.push(marker);
  }
  const named = new Set(visible.map(m => m.annotation.siteId).filter(Boolean));
  const priority = ({ siteId, status, cls, rank, tier }) => {
    if (siteId && siteId === context.selectedId) return -2;
    if (context.monitoring && status === 'alert') return -1;
    if (cls === 'area' || cls === 'water') return 0;
    if (siteId) return (context.monitoring ? 1 : 10) + rank;
    return (context.monitoring ? 20 : 1) + tier;
  };
  visible.sort((a, b) => priority(a.annotation) - priority(b.annotation));
  const labels = visible.map(({ annotation: spec }) => ({
    element: spec.element, hidden: named.has(spec.alias),
    gap: spec.siteId ? context.gaps.get(spec.siteId) : 0,
    offsets: ['area', 'water'].includes(spec.cls) ? [[0, 0], [0, -16], [0, 16], [-20, 0], [20, 0]] : undefined,
    prefer: policy.classes[spec.cls].anchor,
  }));
  const placed = layoutMapLabels(map.getContainer(), labels, {
    obstacles: document.querySelectorAll('.leaflet-sites-pane path, .leaflet-selection-pane path, .leaflet-control, .hud-legend, .hud-compass, .leaflet-popup'),
    paths: context.paths,
  });
  const dropped = [];
  for (const marker of visible) {
    const { element, cls, alias } = marker.annotation;
    if (placed.has(element)) continue;
    marker.remove();
    dropped.push({ text: element.textContent, cls, reason: named.has(alias) ? 'ALIAS' : 'NO_CLEAR_POSITION' });
  }
  return { placed, dropped };
}
