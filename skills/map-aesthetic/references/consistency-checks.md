# Consistency checks

Use the project's own checks first. Replace `<skill-dir>` with the installed
folder. Pick the command for the surface you changed; the examples are independent.

```bash
python <skill-dir>/scripts/check_anti_patterns.py <source-path>
python <skill-dir>/scripts/validate_theme.py <theme.json>
python <skill-dir>/scripts/solve_contrast.py --ground "#f2f4f6" --color "#78828d" --target 4.5
```

The first scans source heuristically; verify findings against the actual code
path. The second needs `jsonschema` and checks the [theme contract](theme-contract.md),
including contrast and CIEDE2000 thresholds. The third suggests an OKLCH text
color for a known solid background. Recheck actual rendering over variable tiles.

For a running page, use Node 22+, Playwright and Chromium. Keep the installed
`scripts` directory together. The checker looks for Playwright in the calling
project as well as beside the script. `PLAYWRIGHT_PATH` can name a module entry.

```bash
node <skill-dir>/scripts/consistency.mjs <url> --widths 1440,390 --out <report-dir>
node <skill-dir>/scripts/consistency.mjs <url> --widths 390 --ready '#map.ready' --click '#station-11' --after '.leaflet-popup' --json
```

Replace selectors with the project's own signals. For each width the checker
loads a fresh page and records **one state**, after the optional single click.
`--ready` and `--after` wait for a matching element to be attached, not just
visible. Use a state-specific selector when the action loads data asynchronously.
Without `--after` the original readiness check is repeated. Without `--ready`
the checker uses `[data-testid="ready"][data-state="ready"]` if the status
element exists, otherwise a 1.2 s fallback. It also checks fonts, exposed map
loading/movement and short animations. None of these detects all async work.

`--out` writes `consistency.json`; `--json` prints the same report. Inspect
`states[].map` for engine, hook, zoom and measurement sources. `results[id]` is
an array of findings or `null` with a reason in `skips[id]`. Exit 1 includes
load, readiness, action and page errors; 0 means no FAIL (possibly WARN or SKIP);
2 means the checker could not run. See [observation limits](#adapting-the-rules-to-a-project).

## The rules

### Reading

| Rule | Severity | Fault |
| --- | --- | --- |
| `text-contrast` | FAIL | Text below 4.5:1 against a known solid ground (3:1 for large text). The scan omits uncertain samples such as translucent text and text over map imagery. |
| `body-size` | WARN | A paragraph under 12px. A map panel's note works at 11–12px; running text does not. |
| `tap-target` | WARN | A control under 44px on a touch screen, under 32px with a pointer. |

### One system

| Rule | Severity | Fault |
| --- | --- | --- |
| `button-styles` | FAIL | Buttons within the same navigation or action group have different shapes, heights or label sizes. |
| `heading-scale` | FAIL | A visible heading level has two sizes, or a visible h1 is not larger than a visible h2. |
| `radius-family` | WARN | More than three corner radii in the page. |
| `focus-visible` | FAIL | No `:focus` rule anywhere in the stylesheets. |

### The map itself

| Rule | Severity | Fault |
| --- | --- | --- |
| `annotation-overlap` | FAIL | Two in-view label rectangles intersect by more than 1 CSS px on both axes. |
| `annotation-outside` | FAIL | A partially visible label crosses a map edge by more than 1 CSS px. |
| `popup-covers-feature` | FAIL | The popup covers the feature it describes. |
| `sheet-covers-selection` | FAIL | A visible sheet intersects the selected marker or the full popup shell. |
| `legend-correspondence` | FAIL | A bound legend colour is missing from the observable palette. This is a one-way check. |
| `attribution-present` | FAIL | The map carries only the engine's name; the data source is not named. |
| `controls-reachable` | WARN | No zoom control, or one under 28px. |

### Words

| Rule | Severity | Fault |
| --- | --- | --- |
| `filler-words` | WARN | A button or heading that says 了解更多 / 一站式 / Learn more. |
| `placeholder-text` | FAIL | A bracketed stand-in, lorem ipsum, TODO or 待补充 left in visible text. |
| `label-not-noun` | WARN | A heading or button that names a category instead of a thing. |

### Motion

| Rule | Severity | Fault |
| --- | --- | --- |
| `scroll-reveal` | FAIL | An animation named for a reveal, fade-in or rise. |
| `motion-duration` | WARN | A duration that is not one of the tokens in [interaction](interaction.md). |
| `reduced-motion` | WARN | Under `prefers-reduced-motion`, a rendered element is fully transparent or an animation is still running. Static partial opacity is not treated as motion. |

### The anti-patterns that show in a rendered page

| Rule | Severity | Fault |
| --- | --- | --- |
| `raw-colour` | FAIL | A pure saturated hue anywhere on the page. |
| `opaque-fill` | FAIL | A thematic area in the districts pane filled opaque. |
| `cursor-pointer` | WARN | An interactive path without `cursor: pointer`. |
| `default-popup` | WARN | The popup wrapper still has the engine's border radius and heavy shadow. |
| `pin-density` | WARN | More than 30 image pin icons on the map. |
| `attribution-legible` | FAIL | The attribution hidden, faded below 0.5, or set under 9px. |
| `tabular-numbers` | WARN | A figure whose element and ancestors never set `tabular-nums`. |

## What the checker cannot decide

It measures the rendered page. It does not know whether the hierarchy is right,
whether the palette says what the reader needs it to say, or whether the route
reads as a route. Those stay with a person, and a clean run is not a verdict.

It also cannot see what is not on the page: a missing layer, a legend entry for a
class that has no member, a source that was swapped without being recorded.

## Adapting the rules to a project

**Start with the DOM.** A single `.leaflet-container` or `.maplibregl-map`
enables checks of standard zoom controls and attribution. Open compact credits to
check their legibility. Custom controls require separate inspection. An unknown
engine skips SDK-specific rules. Use `data-map-root` for generic DOM geometry.

**Add only the missing observations.** If the project allows a test-only hook,
expose synchronous readers on `window.__mapAesthetic`. The bundled pages also
support `__demo` or `__case` (first available object wins, no merging). All boxes
use viewport CSS pixels, with finite `left`, `top`, `right`, `bottom`, as in
`getBoundingClientRect()`. Do not mix canvas device pixels and map-local pixels.

| Observation | DOM inside the root | Optional hook |
| --- | --- | --- |
| Map | One recognized container | `map` (SDK instance with `getContainer()` to choose among maps), `mapBox()` |
| Labels | Text ranges in `[data-map-label]`, `.map-label`, `.leaflet-tooltip` | `labelBoxes()` → array of boxes with `text` and optional tighter `textBox` |
| Popup | One visible SDK popup or `[data-map-popup]` | `popupFrameBox()` → outer rectangle |
| Selection | One `[data-map-marker="ID"][aria-selected="true"]` | `selected()` → ID, `markerBox(id)` → rectangle or `null` |
| Sheet | One visible `[data-map-sheet]` | `sheetBox()` → rectangle or `null` (also works for sibling panels) |
| Legend | `[data-map-legend] [data-color]` or `[data-testid="legend"] [data-color]` | `legendColors()` → array of `{ text, bound }`; `mapColors()` → array of CSS colors |

For example, with a MapLibre instance and a sibling sheet in the app's test build:

```js
window.__mapAesthetic = {
  map,
  selected: () => selectedId,
  markerBox: id => markers.get(id)?.getElement()?.getBoundingClientRect() ?? null,
  sheetBox: () => document.querySelector('.sheet.open')?.getBoundingClientRect() ?? null,
};
```

- For WebGL circles use `map.project()` plus the map's viewport origin and
  rendered radius including stroke on a flat, unscaled map. Check the actual
  transform for pitched or scaled views. A missing target skips both overlap
  rules. The built-in MapLibre check excludes the triangular pointer when testing
  the marker, but includes the whole shell against a sheet. Check clipping,
  close-button reachability and stacking order separately.
- No label geometry means SKIP, including canvas glyphs. `map.overlapPairs`
  counts pairs up to 10,000 (`overlapCapped`); at most eight examples are listed.
  Multiline boxes and rotations are approximations. Compare priority names with
  source data; lower counts can result from hiding labels.
- Without `mapColors()`, the palette comes from Leaflet SVG/marker styles or
  MapLibre `map.getStyle()` fill, line and circle paint. Supported outputs include
  hex, RGB/HSL, `case`, `match`, `step` and `interpolate` stops. An unmatched
  binding with unresolved dynamic paint is SKIP. A match says nothing about
  class meaning, actual pixels, visibility of any one feature or WCAG compliance.
