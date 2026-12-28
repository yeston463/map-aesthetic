# 0.4.0 candidate — local verification, 2026-12-27

Windows, Python 3.13.6, Node 24.19.0 and Chromium through Playwright. This
record covers the working tree based on `93d9f6d`; it is a local candidate, not
a published GitHub release. The 0.3 record remains available as historical
evidence in [verification-v0.3.md](verification-v0.3.md).

## What changed

- `inspectMap()` is an SDK-neutral, read-only observation layer. It recognizes a
  single Leaflet or MapLibre container from the DOM, or uses a test hook's
  `map.getContainer()` when a page has multiple maps.
- The checker can measure DOM text ranges for labels, bound legend colours,
  standard attribution and zoom controls, visible popups and bottom sheets. It
  uses explicit SKIP reasons when Canvas/WebGL geometry, a selected target or a
  dynamic paint expression cannot be observed.
- Leaflet-specific checks are scoped to Leaflet instead of being silently
  applied to MapLibre. MapLibre style paint is inspected at the active zoom.
- Readiness waits for fonts, exposed map loading/movement and short transitions;
  `--after` can wait for a state-specific selector after a click.
- The Leaflet case now supplies tight text boxes separately from padded label
  placement boxes. The MapLibre case supplies a projected selection box that
  includes the rendered selection stroke. Mobile case CSS reserves the sheet
  and keeps the popup close control reachable.
- The checker and demo regression are part of CI. The release documentation,
  READMEs and package metadata now describe v0.4.0.

## Executed checks

| Check | Result | Evidence / scope |
| --- | --- | --- |
| Python project and metadata checks | Passed | `python scripts/check_project.py` |
| Citations, offline only | Passed | 36 URLs, 35 claims, 34 adapter citations; no network used |
| Python unit tests | Passed | `python -m unittest discover -s tests -v`; 35 tests passed |
| Node suite | Passed | `npm run test:node`; 58 tests passed |
| Browser suite | Passed | `npm run test:browser`; 25 tests passed |
| Demo consistency regression | Passed | `npm run verify:demo`; three styles × selected/unselected × four widths, 0 FAIL and 0 WARN |
| Leaflet and MapLibre cases | Passed | `npm run case:verify`; 89/89 assertions passed, 10 observations recorded separately |
| Pixel measurements | Passed | `python scripts/measure_case_pixels.py`; improved fixture had no flags |
| Production build | Passed | `npm run build` |
| Claim ledger | Passed | `python skills/map-aesthetic/scripts/audit_claims.py`; 21/21 claims consistent |
| Skill package | Passed | package and extraction verification; v0.4 ZIP contains the reviewed skill files and manifest |
| Diff hygiene | Passed | `git diff --check` |

The demo regression intentionally reports SKIP for an unopened popup and for a
sheet that does not exist in the current state. Those cells are listed in each
JSON report and are not counted as passes. The selected-state runs evaluate the
popup geometry after the click; the mobile sheet rule is evaluated where a
visible sheet is present.

## Cross-SDK observation regression

`tests-node/map-observations.test.mjs` exercises:

- Leaflet baseline and improved mobile selection, including independent marker
  and popup occlusion by the sheet.
- Leaflet desktop selection after popup fade-in, not merely after the permanent
  ready flag.
- DOM-only labels, clipping, hidden elements, missing selection targets and
  padded label placement boxes.
- MapLibre at 1280px and 390px, including controls, attribution, projected
  selection, popup state, theme reload and style-paint legend correspondence.
- Hidden and out-of-scale MapLibre layers plus an unresolved dynamic paint
  expression, which must produce an explicit SKIP rather than a false pass.

The local vector case runs MapLibre GL JS 6.16.0. It does not prove Mapbox GL JS
or Mapbox Standard compatibility. No live provider account, remote tiles or
external fonts were used.

## Visual and pixel evidence

The case verifier uses the fixed desktop comparison viewport 1280 × 1100 and a
390 × 844 mobile viewport. In the improved Leaflet case the text-box collision
count is zero while the two protected names remain in view. On mobile, the
selected marker and the complete popup remain above the bottom sheet. Pixel
measurements use CIEDE2000 for fixture colour separation; they are not a beauty
score or a WCAG result. The baseline still demonstrates the authored missing-data
colour ambiguity, while the improved fixture separates missing data.

To create fresh evidence without replacing historical files:

```powershell
$env:CASE_EVIDENCE_DIR = Join-Path (Get-Location) '.tmp/v0.4/cases'
$env:DEMO_EVIDENCE_DIR = Join-Path (Get-Location) '.tmp/v0.4/demo'
npm.cmd run case:verify
python scripts/measure_case_pixels.py
npm.cmd run verify:demo
```

The checker can be run against a real page with no demo hook:

```sh
node skills/map-aesthetic/scripts/consistency.mjs \
  https://example.test/map --widths 1440,390 \
  --ready '[data-map-ready="true"]' \
  --click '[data-testid="station-11"]' \
  --after '.leaflet-popup' --json --out .tmp/map-check
```

## Limits

The observation layer does not infer label geometry from Canvas glyphs, prove
that every data class has a legend entry, interpret semantic colour meaning,
measure text over imagery, or establish WCAG conformance. WebGL projected boxes
need a project-specific check for pitch, rotation, scaling and stroke semantics.
The bundled fixtures are authored synthetic pages; they demonstrate the checker
and case behavior but do not establish that an arbitrary agent will improve an
arbitrary production map. Mapbox GL JS, ArcGIS JS, AMap and Baidu Maps remain
documentation-only or unverified in this repository.

## Follow-up verification — 2026-12-28

Additional local changes and checks performed after the 2026-12-27 record above:

- **Three-directions demo fixes:** restored `>= 32px` switcher button height at
  `1024px`/`768px` (clearing the `tap-target` WARN regression across all 6
  `verify:demo` runs), fixed mobile bottom-sheet handle clipping, increased
  Leaflet control/attribution CSS specificity for dark mode, prevented station
  throughput wrapping, and removed hard-coded Playwright paths in
  `capture.mjs`/`compare.mjs`.
- **Alpine atlas (Interlaken + Mt. Fuji / Fuji Five Lakes):** fixed short
  landscape framing and horizontal-lake label offsets so all 7 Fuji stops and
  all 5 lakes stay visible and clear at `844×390`; added Fuji and region-switch
  coverage in `tests-browser/alpine-atlas.spec.js`; updated
  `demo/alpine-atlas/README.md`, `THIRD_PARTY.md` and `build_relief_demo.py`.
- **Self-hosted refined verifier:** `demo/street-atlas-refined/verify.mjs` now
  starts its own ephemeral server unless `CASE_BASE` is set.
- **Self-contained relief skill pipeline:** added
  `skills/map-aesthetic/scripts/prepare_relief.py` and
  `scripts/requirements-prepare.txt`, expanded
  `references/scenarios/alpine-relief.md` with the 3-step pipeline, styling
  tokens, framing/offset contracts and friction lessons, and clarified in
  `SKILL.md` / `alpine-relief.md` that keyless public tiles (Mapterhorn DEM and
  OpenFreeMap vectors) may be fetched and cached locally during preparation when
  needed for terrain relief (never hotlinked at runtime). Fixed `water_name`
  `LineString` extraction after testing against real OpenFreeMap tiles
  (automatically recovered 4/5 labeled Fuji lakes and Lake Ashi in Hakone;
  tiny unlabeled lakes still need offline polygon visual centers).
- **Updated checks passed:** `python -m unittest discover -s tests -q` (43
  tests), `npm run test:browser` (30 tests), `npm run verify:demo` (CLEAN: 0/6
  not clean), `node demo/street-atlas-refined/verify.mjs` (5/5), `check_project.py`,
  `audit_claims.py` (21/21), `package_skill.py` + `verify_skill_package.py`
  (46 payload files + `MANIFEST.json`, 11/11 checks), `build_website.py`, and
  `git diff --check`.
- **Live `prepare_relief.py --fetch` test:** with `mapbox-vector-tile==2.2.0`
  installed into `.tmp/mvt-deps`, fetched a fresh 2×2 z12 Hakone / Lake Ashi
  crop (`138.97 35.18 139.06 35.25`) from Mapterhorn + OpenFreeMap and rendered
  `relief.webp` + `plain.webp` + `layer.json` via `render_relief.py --compare`
  (24 names including `芦ノ湖` and 8+ peaks), then inspected both WebP outputs.
- **Isolated Fuji skill test (limits):** a fresh subagent given only the
  extracted `map-aesthetic-0.4.0.zip` and preprocessed raw Fuji inputs
  (`dem.png`, `context.geojson`, `names.json`, `itinerary.json`, offline Leaflet
  1.9.4) built a working interactive app with 0 errors, 0 external requests, and
  0 label overlaps/clips across `1440×900`, `390×844` and `844×390`. That run
  predated the final `alpine-relief.md` friction edits and the `water_name`
  `LineString` fix, and did not test live `--fetch` inside the isolated agent.
  It is a single qualitative check, not a comparative benchmark.
- **Additional live checks (2026-12-28):**
  - `demo/three-directions/capture.mjs` (expanded the collapsed mobile sheet
    before clicking `S01`) and `compare.mjs` ran end-to-end against a temporary
    local server: all 6 desktop/mobile states passed (`annotationsNeverOverlap`,
    `annotationsStayInsideMap`, `sameRenderedData`, `sameBasemapGeometry`,
    `eachDirectionHasItsOwnBasemap`, `allStatesClean`, `allPopupsInsideMap`,
    `noSheetOcclusion`, `maxTipOffsetPx: 0.5`).
  - `python scripts/check_citations.py` (live): 43 URLs and 35 claims checked,
    0 failures, 1 blocked (`https://www.swisstopo.admin.ch/en/height-model-swissalti3d`,
    local `SSL: CERTIFICATE_VERIFY_FAILED`, exit code 2 — unverified, not a pass).
  - `website/index.html` updated to mention Mt. Fuji and district comparison,
    with GSI Japan attribution added; local `build_website.py` passed.
