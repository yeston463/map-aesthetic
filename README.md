# Map Aesthetic

[简体中文](README.zh-CN.md) · [Project design / 项目设计](docs/project-design.zh-CN.md)

An agent skill for improving the cartography and interface of existing web maps.
It coordinates basemaps, business layers, labels, legends, controls, and popups
through a shared design process and SDK-specific guidance.

**0.4.0 local candidate.** The [skill entry](skills/map-aesthetic/SKILL.md) routes by task,
and the browser checker observes standard Leaflet/MapLibre controls, DOM label text,
open popups, sheets and style palettes without requiring a demo-specific hook. The runnable
fixtures use Leaflet and MapLibre. Mapbox GL JS and other provider runtimes remain unverified.

![Actual Leaflet demo: identical synthetic vectors with plain and refined styling](docs/images/demo-desktop.png)

[Night theme and selection](docs/images/demo-night.png) · [Mobile layout](docs/images/demo-mobile.png)

## What it does

Start with four questions: **What should readers find first? Which landmarks must
stay? What competes for attention? Which action will test the change?**

| Task | Start here | What to check |
| --- | --- | --- |
| Redesign or reference match | [Design direction](skills/map-aesthetic/references/design-direction.md) | Compare the reading order at the same busy junction or cluster |
| Homepage-style terrain | [Alpine route guide](skills/map-aesthetic/references/scenarios/alpine-relief.md) | Trace the route across sunlit rock and shaded forest, then check the endpoints and lake name on a phone |
| Specific defect | Pick [one scenario](skills/map-aesthetic/references/scenarios/README.md); consult the engine guide only for SDK work | For example, check both label collisions and retained priority names |
| Screenshot only | Locate visible conflicts and distinguish observations from inferences | Specify the edit and a reproducible acceptance check; mark untested behavior |

With source, edit the existing project. When runnable, open matched captures and
exercise real controls. Check the rendered map, legend and panels; correct regressions
and recapture. Use the [theme contract](skills/map-aesthetic/references/theme-contract.md)
when producing theme JSON.

The repository distributes an instruction-based skill, references, optional
theme validation, executable case projects, and a demonstration. It does not contain a
universal map SDK wrapper, an automatic style converter, or a production integration for every provider.

## Coverage

| SDK family | Included guidance | Runtime evidence in this repository |
| --- | --- | --- |
| [Leaflet](skills/map-aesthetic/references/adapters/leaflet.md) | Raster/vector boundary, symbols, panes, controls, lifecycle | Local synthetic raster case ([cases/leaflet-raster/](cases/leaflet-raster/)) and vector demo; see the current verification record |
| [ArcGIS JS](skills/map-aesthetic/references/adapters/arcgis.md) | Layer types, renderers, labels, vector basemaps, UI | Documentation only; no runtime integration tested |
| [Mapbox GL JS](skills/map-aesthetic/references/adapters/mapbox.md) | Classic styles, Standard configuration/slots, style reload | Documentation and [unverified integration example](cases/mapbox-style/mapbox-gl-variant.js) only |
| MapLibre GL JS 6.16.0 | Local GeoJSON style restoration fixture | [Runnable local case](cases/mapbox-style/); does not validate Mapbox |
| [AMap / 高德](skills/map-aesthetic/references/adapters/amap.md) | Published styles, feature visibility, overlays, controls | Documentation only; no runtime integration tested |
| [Baidu / 百度](skills/map-aesthetic/references/adapters/baidu.md) | Version-aware styling, overlays, controls, compatibility | Documentation only; no runtime integration tested |

Documentation adapters are decision guides, not executable adapter classes.
Each records dated official sources; implementation must check the actual SDK version.

## Runnable cases

The repository ships two standalone, fully executable case projects under `cases/`:

1. **Leaflet Raster Basemap Case** ([cases/leaflet-raster/](cases/leaflet-raster/)):
   - Demonstrates visual refinement against **immutable raster tiles** where roads and labels cannot be independently recolored.
   - Compare the [baseline](cases/evidence/leaflet-baseline-map.png) with the [refinement](cases/evidence/leaflet-improved-map.png). Trace the route across the street network and locate both orientation labels (江岸片区 and 新港河). The regression checks collisions and retention together.
   - Delivers baseline, improved version, code diff ([IMPROVEMENT.patch](cases/leaflet-raster/IMPROVEMENT.patch)), pixel measurements, and exploratory raster filter/opacity variants.
2. **MapLibre Local Vector Style Case** ([cases/mapbox-style/](cases/mapbox-style/)):
   - Demonstrates vector style hierarchy, route casing, Chinese label halos, and day/night theme switching (`quiet-analysis` vs `night-operations`).
   - Implements idempotent `style.load` restoration ([restore.js](cases/mapbox-style/restore.js)) ensuring owned resources and selection survive eight serial switches in this fixture; heap-memory leaks are not measured.
   - Includes an unverified Mapbox GL JS integration example ([mapbox-gl-variant.js](cases/mapbox-style/mapbox-gl-variant.js)) and cloud setup steps ([REMAINING_STEPS.md](cases/mapbox-style/REMAINING_STEPS.md)).

Start the local case server from the repository root (Node 22.12+):

```sh
npm ci  # once, to install Leaflet and MapLibre locally
npm run case:serve
```

Open `http://127.0.0.1:4174/cases/` in your browser. For the homepage example, visit
`http://127.0.0.1:4174/demo/alpine-atlas/`. Switch between two local bases at the same extent
and explore nine stops on an illustrative route. [Data sources and rebuild steps](demo/alpine-atlas/README.md).
The same server also hosts
the [street atlas](demo/street-atlas/README.md), [multi-route operations map](demo/street-atlas-scene/README.md)
and [cultural atlas](demo/cultural-atlas/README.md). Run automated functional and aesthetic verification:

```sh
npm run case:verify
python scripts/measure_case_pixels.py
```

The verifier owns a temporary loopback server. Install Python development dependencies
for pixel measurement. These fixture regressions, the [older load exercise](output/agent-skill-load-report.md)
and [historical comparisons](skills/map-aesthetic/references/evaluation-status.md) do not establish
that this revision improves agent output.

## Scenario decision guides

Targeted, practical guidance for specific frontend map challenges is organized in [skills/map-aesthetic/references/scenarios/](skills/map-aesthetic/references/scenarios/README.md):

- [Shaded relief](skills/map-aesthetic/references/scenarios/alpine-relief.md): prepare regional DEM/vector tiles (`prepare_relief.py`), render a Web Mercator base (`render_relief.py`), and place live labels around the route (`atlas-layout.mjs`). The skill ZIP includes the reference image, scripts, styling recipe, and optional `requirements-prepare.txt` / `requirements-relief.txt`.
- [Dense points](skills/map-aesthetic/references/scenarios/dense-points.md): scale-dependent radius tiering, knockout strokes, and priority filtering.
- [Route and road confusion](skills/map-aesthetic/references/scenarios/route-road-confusion.md): dual-stroke casing (`casingWidthPx > widthPx`) and hue separation.
- [Thematic choropleth vs labels](skills/map-aesthetic/references/scenarios/thematic-choropleth-vs-labels.md): layer slot sinking, opacity calibration, and missing-data hatch patterns.
- [Chinese long label collisions](skills/map-aesthetic/references/scenarios/chinese-long-labels.md): scale-aware placement, preserving distinguishing terms and checking for ambiguous abbreviations.
- [Dark mode contrast](skills/map-aesthetic/references/scenarios/dark-mode-contrast.md): water/land separation, ordered ramps, legend direction and glare reduction.
- [Mobile sheet and popup occlusion](skills/map-aesthetic/references/scenarios/mobile-sheet-popup-occlusion.md): vertical popup offsets, autoPan padding, and reserve bottom safe margins.

## Install the skill

If you have the skill ZIP, extract its `map-aesthetic` folder directly into the
skill directory below. For a source installation, clone the repository:

```sh
git clone https://github.com/yeston463/map-aesthetic.git
cd map-aesthetic
```

Copy **only** `skills/map-aesthetic` into your
agent's skill directory. For Codex's current user-scoped discovery, use
`~/.agents/skills/map-aesthetic`; repository-scoped installation uses
`<target-project>/.agents/skills/map-aesthetic`. See the
[official Codex skill locations](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills).

On macOS / Linux, from this repository:

```sh
mkdir -p ~/.agents/skills
cp -R skills/map-aesthetic ~/.agents/skills/
```

On Windows PowerShell, from this repository:

```powershell
$mapSkillDestination = Join-Path $env:USERPROFILE '.agents\skills'
New-Item -ItemType Directory -Force -Path $mapSkillDestination | Out-Null
Copy-Item -LiteralPath '.\skills\map-aesthetic' -Destination $mapSkillDestination -Recurse
```

Inspect an existing installation before copying an update. Codex detects skill
changes automatically; restart if it does not appear. Other Agent Skills-capable
tools can load the same `SKILL.md`; host-specific discovery is not tested here.
`agents/openai.yaml` is optional Codex UI metadata. No npm package is needed to
read the skill. Optional diagnostics use Python or Node and Playwright.

## Use it

```text
Use $map-aesthetic to refine this logistics map. Keep the current SDK,
provider, data meanings, and interactions. Reduce background noise,
emphasize routes and exceptional sites, unify the legend and popups,
then verify overview, working, and detail views on desktop and mobile.
```

Also supported: visual audits, reference-led refinement, day/night themes,
label hierarchy, cross-SDK DOM observation, and screenshot-only reviews.
Screenshot-only work produces a specification and implementation guidance; it
cannot establish runtime success.

## Run the demo

Node 22.12+ and npm are required. Install packages once; the running demo uses
no map key, provider basemap, remote font, or external tile request.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite (`http://127.0.0.1:4173/`). Compare the same synthetic data before and
after refinement, change themes, select sites, and inspect scale behavior.
The fixture is a fictional local coordinate plane, not an authoritative map.

## Validate changes

Python 3.10+ is supported by the validation tools.

```sh
python -m pip install -r requirements-dev.txt
python scripts/check_project.py
python scripts/check_citations.py --offline
python -m unittest discover -s tests -v
python skills/map-aesthetic/scripts/audit_claims.py
python scripts/package_skill.py
python scripts/verify_skill_package.py
npm run build
npx playwright install chromium
npm run test:browser
npm run test:node
npm run verify:demo
npm run case:verify
python scripts/measure_case_pixels.py
```

Theme files can be checked independently:

```sh
python skills/map-aesthetic/scripts/validate_theme.py path/to/theme.json
```

The validator checks structure, three UI text-contrast pairs, CIEDE2000 separability
between context surfaces and data classes, semantic rules (missing data, diverging ramps,
class bindings, selection modes), and token invariants.

Citations are checked separately. Provider documentation sites are single-page apps,
so a removed page can still answer HTTP 200; the check therefore pairs each adapter
citation with tokens that must appear on the page it opens.

```sh
python scripts/check_citations.py --offline   # claim table, no network
python scripts/check_citations.py             # resolve citations and confirm claims
```

Exit code 2 means the network blocked the conclusion, not that the citations hold.

## Project layout

```text
skills/map-aesthetic/   Installable skill, references, themes, scenarios, validator
cases/                  Fully runnable Leaflet raster and MapLibre vector case projects
demo/                   Credential-free Leaflet comparison using synthetic local vectors
docs/                   Detailed design, verification records, release procedure, screenshots
evals/                  Behavioral scenarios, forward evaluation results, raw fixtures
tests/                  Theme-validator and package tests
tests-browser/          Browser checks for the demonstration
scripts/                Verification and measurement scripts
.github/                CI and issue / pull-request templates
```

## Contribute and release

Start with [contributing](CONTRIBUTING.md), the [behavioral scenarios](evals/cases.md),
the [0.4 verification record](docs/verification-v0.4.md), and the [release procedure](docs/releasing.md). Future coverage should grow through
real integration evidence, not provider-name lists. The detailed
[project design](docs/project-design.zh-CN.md) describes the roadmap and support levels.

MIT covers this project's original files. Dependencies retain their own licenses;
provider SDKs, map data, accounts, and service terms remain separate. See
[third-party notices](THIRD_PARTY.md). This project is independent of the named map providers.
