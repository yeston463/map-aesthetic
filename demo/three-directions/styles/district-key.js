// The same partition drives fills, row counts, labels and the key. Null is
// outside both scales; the mean is calculated from observed districts only.
export function districtClass(value, measure, mean, breaks) {
  if (value == null) return -1;
  if (measure !== 'deviation') return breaks.filter(limit => value >= limit).length;
  const delta = (value - mean) / mean;
  return delta < -.4 ? 0 : delta < -.05 ? 1 : delta <= .05 ? 2 : delta <= .4 ? 3 : 4;
}

export function districtKey(districts, measure, context) {
  const { breaks, missing } = districts;
  const relative = measure === 'deviation';
  const colors = relative ? districts.deviation.ramp : districts.ramp;
  const labels = relative ? ['< −40%', '−40% 至 < −5%', '−5% 至 +5%', '> +5% 至 +40%', '> +40%']
    : [`< ${breaks[0]}`, ...breaks.slice(1).map((limit, i) => `${breaks[i]} 至 < ${limit}`), `≥ ${breaks.at(-1)}`];
  return [
    ...colors.map((color, i) => ({ kind: 'area', color, text: labels[i], value: `${context.classCounts[i] ?? 0} 个片区` })),
    { kind: 'missing', color: missing.fillColor, hatchColor: missing.hatchColor, pattern: missing.pattern,
      text: missing.label, value: `${context.missingCount} 个片区` },
  ];
}
