---
name: map-aesthetic
description: Audit or improve existing web maps from source, running pages, screenshots or visual references. Use for cartography, map composition, basemaps, shaded relief (地形晕渲), DEMs, contours, thematic layers, routes, Chinese labels, legends, controls and popups in Leaflet, MapLibre GL JS, Mapbox GL JS, ArcGIS JS, AMap (高德) or Baidu Maps (百度).
license: MIT
---

# Map Aesthetic

Make the reader's main action easier in the existing map. Start with the map,
not a preset. Keep the scope proportional to the request.

## 1. Identify the task and capture the problem

- **Source + change request:** implement in the original project. Inspect the
  actual version, wrapper, initialization, layers, data and UI involved.
- **Audit or read-only page:** reproduce what you can; prioritize findings by
  effect on the task. Give specific edit points and acceptance checks.
- **Screenshot only:** locate the conflict in the image, separate observation
  from likely cause, and propose a specification. Do not infer SDK, interaction
  success or pixel measurements without evidence. No implementation claims.
- **Reference image:** translate its hierarchy, spacing and contrast to the
  target's data and constraints. Keep the target geography and semantics.

When runnable, capture the original map and UI together. Record viewport,
extent, data, theme and open panels/selection. Save a reversible baseline.
Infer the brief from the project; ask only if a missing fact changes the work.

## 2. Choose a direction before editing

Name the **first thing to find**, **context to keep**, **competing element to
quiet**, and **action that will prove the change**. For example: “Follow the
active route through the interchange; retain exit names, quiet secondary
boundaries, then trace both turns with the directions panel open.”

Start with zero or one guide below. Do not transfer one scenario's palette,
serif type, or terrain to another. For an isolated fix, go straight to that
problem. Add a section only for a concrete unanswered question. Stop reading
when you can make and check the next edit. Skip project history and ledgers.

| Need | Open only the matching guide |
| --- | --- |
| Choose aesthetic grammar for a map genre (ops, thematic, guide, relief, schematic, imagery) | [Scenario aesthetic profiles](references/scenario-profiles.md) |
| Map Aesthetic homepage map, terrain, outdoor routes or atlas relief | [Visual reference, DEM renderer and live labels](references/scenarios/alpine-relief.md) |
| Redesign, composition, reference or critique | [Design decisions and contrasting examples](references/design-direction.md) |
| Data encoding, scale or layer ownership | [Cartography](references/cartographic-design.md) |
| Crowding | [Points](references/scenarios/dense-points.md) or [long Chinese labels](references/scenarios/chinese-long-labels.md) |
| Background competition | [Route vs road](references/scenarios/route-road-confusion.md) or [areas vs names](references/scenarios/thematic-choropleth-vs-labels.md) |
| Theme | [Night contrast](references/scenarios/dark-mode-contrast.md) or [theme JSON contract](references/theme-contract.md) |
| Map UI | [Mobile occlusion](references/scenarios/mobile-sheet-popup-occlusion.md), [interaction](references/interaction.md) or [copy](references/interface-copy.md) |
| Broader review | [Anti-patterns](references/anti-patterns.md) or [visual QA matrix](references/visual-qa.md) |

## 3. Change the surface that owns the problem

For SDK-specific changes consult only the installed engine's guide:
[Leaflet](references/adapters/leaflet.md), [ArcGIS](references/adapters/arcgis.md),
[Mapbox GL JS](references/adapters/mapbox.md), [AMap](references/adapters/amap.md),
or [Baidu](references/adapters/baidu.md). For MapLibre or another engine, check
its versioned APIs directly. MapLibre runs do not verify Mapbox or Standard.

- Map each change to a real layer, provider setting or DOM component. Mark
  capabilities native, approximate, unavailable or unverified. Raster roads and
  names baked into tiles cannot be recolored separately. Work on overlays instead.
- For the homepage look, inspect the reference in the terrain guide. Use actual
  elevation and mapped shorelines. When local DEM or context data is missing and
  the task needs shaded relief, you may fetch keyless public tiles (Mapterhorn DEM
  and OpenFreeMap vectors) via `<skill-dir>/scripts/prepare_relief.py --fetch`,
  cache them locally, render static local base images, and credit the real
  elevation authority and OSM (unless offline-only or provider-locked). Keep the
  route and names live; transfer the hierarchy if fetching is blocked. Never fake terrain.
- Preserve provider, attribution, branding, CRS, geometry, IDs, class breaks,
  units, data meanings and interactions. Never move coordinates for appearance.
  Keep category, value, alert, missing and selection distinguishable in the legend.
- Reuse tokens, scoped styles and public APIs. Tie density and symbol changes to
  ground scale, not shared zoom numbers. Apply on readiness; handle resize,
  style reload and teardown without duplicating resources or losing selection.
- If access is missing, finish feasible work and specify the remaining provider
  step. Never invent keys, permissions, service responses or captures.

## 4. Inspect, correct, and report

1. Wait for data, fonts, tiles and motion to settle. Repeat the same view and
   **open the before/after images**. At a glance, what wins now? At actual size,
   can the reader still identify the protected names, values and landmarks?
2. Exercise the promised action through real controls. Check the rendered result,
   not just state. For mobile, check target, whole popup and close control against
   the map and sheet after panning. For density, compare collisions **and** retained
   priority labels. Check the affected scale boundary or alternate state.
3. Fix the most consequential remaining conflict and recapture that state. If a
   change trades away essential context, revise or revert it. If images cannot be
   inspected, say so; saving a screenshot is not a visual review.
4. Run relevant project checks. For theme JSON use `python <skill-dir>/scripts/validate_theme.py <theme.json>`
   with `jsonschema`. For other diagnostics see [checker commands and limits](references/consistency-checks.md).
   Investigate FAIL, inspect WARN, and treat SKIP as untested. Passing rules do
   not establish design quality or skill effectiveness.

Report in the user's language: decision, actual changes or specification,
before/after observations and evidence, unresolved limits and rollback. Separate
executed checks from proposals. Use the [report template](assets/templates/audit-report.md)
only for a full audit.
