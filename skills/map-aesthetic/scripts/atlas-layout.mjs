// Small DOM/SVG label sets. All coordinates, halo padding and dimensions are
// CSS pixels in the map viewport. Call again after fonts or the camera change.
function crosses([a, b, radius = 0], box) {
  // Intersect the ranges of the segment parameter allowed by each axis. A
  // diagonal route should not reserve its entire rectangular bounding box.
  let enter = 0, exit = 1;
  for (const [axis, min, max] of [['x', box.left - radius, box.right + radius],
    ['y', box.top - radius, box.bottom + radius]]) {
    const delta = b[axis] - a[axis];
    if (delta === 0) {
      if (a[axis] < min || a[axis] > max) return false;
    } else {
      const t0 = (min - a[axis]) / delta, t1 = (max - a[axis]) / delta;
      enter = Math.max(enter, Math.min(t0, t1));
      exit = Math.min(exit, Math.max(t0, t1));
      if (enter > exit) return false;
    }
  }
  return true;
}

export function placeAtlasLabels(labels, { width, height, obstacles = [], segments = [], padding = 4 }) {
  const occupied = [...obstacles];
  const placed = new Map();
  // Input order is semantic priority. Offsets describe possible label centres
  // relative to the fixed point; the geographic feature is never displaced.
  for (const { id, x, y, w, h, offsets = [[0, 0]] } of labels) {
    if (x < 0 || x > width || y < 0 || y > height) continue;
    for (const [dx, dy] of offsets) {
      const box = {
        left: x + dx - w / 2 - padding, right: x + dx + w / 2 + padding,
        top: y + dy - h / 2 - padding, bottom: y + dy + h / 2 + padding,
      };
      if (box.left < 0 || box.right > width || box.top < 0 || box.bottom > height) continue;
      if (occupied.some(b => b.right > box.left && b.left < box.right &&
          b.top < box.bottom && b.bottom > box.top)) continue;
      if (segments.some(segment => crosses(segment, box))) continue;
      occupied.push(box);
      placed.set(id, { x: x + dx, y: y + dy });
      break;
    }
  }
  return placed;
}

// DOM adapter for unrotated labels. The label's positioned parent has its
// top-left corner at the geographic anchor. Only the text child is moved.
// Measure in one pass, solve in map pixels, then write the results together.
export function layoutMapLabels(container, labels, { obstacles = [], paths = [], padding = 3 } = {}) {
  const frame = container.getBoundingClientRect();
  const boxes = [];
  for (const el of obstacles) {
    if (!el?.isConnected) continue;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height || getComputedStyle(el).visibility === 'hidden') continue;
    boxes.push({ left: box.left - frame.left, right: box.right - frame.left,
      top: box.top - frame.top, bottom: box.bottom - frame.top });
  }
  const segments = [];
  for (const { points, width } of paths) {
    for (let i = 1; i < points.length; i++) segments.push([points[i - 1], points[i], width / 2]);
  }
  const candidates = [];
  for (const { element, gap = 0, prefer = 'above', offsets: custom, hidden } of labels) {
    if (hidden || !element.isConnected) continue;
    const { width: w, height: h } = element.getBoundingClientRect();
    if (!w || !h) continue;
    const anchor = element.parentElement.getBoundingClientRect();
    const x = anchor.left - frame.left, y = anchor.top - frame.top;
    let offsets = custom ?? [[0, 0]];
    if (!custom && gap > 0) {
      const dx = w / 2 + gap, dy = h / 2 + gap;
      const sides = { above: [0, -dy], below: [0, dy], right: [dx, 0], left: [-dx, 0] };
      const first = Object.hasOwn(sides, prefer) ? sides[prefer] : sides.above;
      offsets = [first, ...Object.values(sides).filter(side => side !== first),
        [dx, -dy], [-dx, -dy], [dx, dy], [-dx, dy]];
    }
    candidates.push({ id: element, x, y, w, h, offsets });
  }
  const placed = placeAtlasLabels(candidates, {
    width: frame.width, height: frame.height, obstacles: boxes, segments, padding,
  });
  for (const { element } of labels) element.style.visibility = placed.has(element) ? '' : 'hidden';
  for (const { id, x, y, w, h } of candidates) {
    const centre = placed.get(id);
    if (centre) id.style.transform = `translate(${centre.x - x - w / 2}px, ${centre.y - y - h / 2}px)`;
  }
  return placed;
}
