# 0.3.0 candidate — local verification, 2026-12-27

Windows, Python 3.13.6, Node 24.19.0, Chromium via Playwright. Local changes
against `93d9f6d`. The [0.2 record](verification.md) and its case reports are
historical. This run used a separate evidence directory.

## What changed for the agent

The [entry](../skills/map-aesthetic/SKILL.md) went from 189 lines / 10,813
characters to 89 lines / 5,787 characters (UTF-8 decoded, LF endings). The entry
plus [design direction](../skills/map-aesthetic/references/design-direction.md)
is 10,476 characters. A Leaflet label fix using the entry, long-label guide and
Leaflet reference totals 14,950. These are possible reading paths, not observed
agent reads, token usage or a measure of design quality.

## Local checks

| Check | Result |
| --- | --- |
| Project metadata, Markdown links, README parity, theme presets and version | Passed |
| Citations, offline only | 36 URLs, 35 claims, 34 adapter citations; no structural errors |
| Python / Node / browser suites | 35 / 52 / 25 tests passed; browser coverage includes nine standalone entry points and two shift-control flows |
| Vite build | Passed |
| [Demo claim ledger](../output/claim-audit.json) | 21/21 anchors and source patterns consistent, including partial implementations |
| [Skill ZIP](../output/package-verification.json) | 38 payload files plus manifest; 11 checks passed, including internal links, hashes and syntax |
| Leaflet and MapLibre cases | 89/89 assertions passed, 10 observations recorded separately |
| Pixel measurements | No flags on the improved fixture; missing data indistinguishable from a value class on the baseline |

## Screenshot review

- **Desktop:** 1280 × 1100 viewport, 1020 × 1015 map, center `[31.2268, 121.4388]`,
  zoom 15. The [baseline](../cases/evidence/leaflet-baseline-map.png) and
  [improved](../cases/evidence/leaflet-improved-map.png) map-only images in the
  repository match this run byte for byte. At the upper left the station text
  no longer runs into 江岸片区. In the lower half 新港河 remains visible. The
  route has a light casing where it crosses the road network. The tradeoff is
  less secondary text: 24 → 14 label boxes, 10 → 0 overlapping pairs. Both
  required names remained in the map frame with S01 selected and after clearing
  selection. The check uses the source names and rendered text bounds; readability
  still needs visual inspection.
- **Thematic areas:** the two gray hatched areas on the right distinguish missing
  values. Minimum sampled missing-to-class ΔE00 rose from 0 to 5.63; minimum
  adjacent class separation fell from 8.91 to 6.82. These are fixture measurements.
- **Mobile:** 390 × 844, S11 selected from the open sheet. In the baseline the
  sheet hid the marker and part of the popup. In the improved view the marker,
  popup and close control sit above it. The map panned to accommodate the sheet;
  this compares the same action, not an identical final camera.

To reproduce the captures and measurements without replacing historical evidence,
set `CASE_EVIDENCE_DIR` for both commands in the same shell. PowerShell example:

```powershell
$env:CASE_EVIDENCE_DIR = Join-Path (Get-Location) '.tmp/v0.3/cases'
npm.cmd run case:verify
python scripts/measure_case_pixels.py
```

Inspect `verification-report.json`, `pixel-measurements.json` and the `leaflet-`
images in that directory. The examples were hand-authored. Automatic discovery,
independent agent outcomes, live provider APIs and remote CI were not tested in
this run. See the [behavioral evaluation specifications](../evals/cases.md).
