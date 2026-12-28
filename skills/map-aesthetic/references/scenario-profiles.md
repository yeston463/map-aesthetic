# Scenario aesthetic profiles / 不同场景的地图审美档案

No single palette, font, or layout fits every map. A visual move that elevates
one genre actively harms another: shaded relief clarifies a ridge traverse yet
distorts perceived values inside a district choropleth; serif lake names read
like an atlas yet slow down an incident wall; dark luminous styling helps a
night operator spot alerts yet breaks daylight printability.

Use this guide when classifying a map's **genre** before borrowing any style,
preset, or reference image. For defect-level fixes (label overlap, mobile
sheets, casing), open only the matching guide in [scenarios/](scenarios/README.md).

## 1. Identify the scenario from project signals

Infer the profile from the map's actual data, basemap, and UI — do not default
to the homepage alpine style or a warm paper palette.

| Signals in the project | Most likely profile |
| --- | --- |
| Elevation/DEM, contours, trails, peaks, lakes, outdoor waypoints | **Outdoor / Relief Atlas** |
| Live `status` / `alert`, telemetry, refresh loops, dark duty room, shift metrics | **Operations / Monitoring Wall** |
| Polygons with numeric `value` / deviation, `null` missing class, class breaks | **Analytical / Thematic Comparison** |
| Categorical `category` / `type`, POI cards, filters, popularity/visits, public discovery | **Cultural / City Guide** |
| Active street route, turn sequence, delivery stops, ETA, dense urban road network | **Street Navigation / Dispatch** |
| Non-geographic or simplified topology, metro lines, migration/story arcs | **Schematic / Topological Diagram** |
| Satellite, aerial, medical/remote-sensing imagery, boundary QA, raw pixel truth | **Imagery / Field Inspection** |

When a single page serves **two** jobs (for example, delivery sites plus a
district comparison toggle), keep one primary mode per view state and flip the
visual levers cleanly when the user switches views rather than averaging them.

## 2. Seven-archetype comparison matrix

| Profile | Base & tone | Hero mark & color role | Type & label priority | Legend & UI chrome | Do NOT copy from other genres | Preset / guide |
| --- | --- | --- | --- | --- | --- | --- |
| **Outdoor / Relief Atlas** | Naturalistic shaded relief, mapped shoreline gradient, subtle contours | Cased warm accent path + tip-anchored finish pin | Editorial hierarchy: summit, endpoints, lakes (Latin italic serif; CJK upright serif), towns | Minimal floating `.key` card; UI dark-mode independent of printed map hues | Flat grey dashboard boxes, glowing alert halos, choropleth fills over relief | [alpine-relief.md](scenarios/alpine-relief.md) (no JSON preset) |
| **Operations / Monitoring Wall** | Low-luminance cool ground; roads **lighter** than land; quiet blocks | Rationed luminous alert ring/badge + active selection; calm normal nodes | Compact sans + `tabular-nums` monospace metrics beside exception names | Dense scannable rows, alert-first sorting, crisp hairline borders | Lush relief, decorative serif fonts, warm paper nostalgia, glowing healthy points | [night-operations.json](../assets/themes/night-operations.json) |
| **Analytical / Thematic Comparison** | Quiet desaturated neutral ground; thin shared borders | **One** ordered sequential or odd diverging ramp; hatched `missing` class | Neutral readable names + values where polygons fit; clear unit & breaks | Explicit ramp direction, breaks, class counts, reference mean if diverging | Heavy hillshade, vivid decorative lakes, rainbow ramps, opaque fills hiding names | [quiet-analysis.json](../assets/themes/quiet-analysis.json) |
| **Cultural / City Guide** | Warm or cool approachable light ground; calm road grid | Distinct categorical hues (CIEDE2000 + deuteranopia checked) + optional graduated size | Inviting title/card hierarchy; compact readable map labels, entrance words kept | Generous popups, category filters, mobile sheet collapsed by default | Monospace alarm styling, harsh neon accents, dense numeric badges on every pin | [public-guide.json](../assets/themes/public-guide.json), [cultural-atlas.json](../assets/themes/cultural-atlas.json) |
| **Street Navigation / Dispatch** | Clear muted urban road hierarchy with street names as anchors | High-contrast cased active route (`casingWidthPx > widthPx`) + ordered stop badges | Junction/road names near turns, active stop & endpoints first | Compact header + step/stop controls; large touch targets (`>= 44px` on mobile) | Pastel low-contrast route lines, heavy polygon fills, removed street names | [route-road-confusion.md](scenarios/route-road-confusion.md) |
| **Schematic / Topological Diagram** | Minimal flat paper/solid ground; non-essential geography removed | Bold distinct line hues, consistent angles/curves, uniform node rings | Short aligned station/event labels; zero overlap along shared corridors | Compact inline line key + narrative caption | Real DEM terrain, dense OSM street grids, literal scale bars when geometry is distorted | No JSON preset (do not force-fit) |
| **Imagery / Field Inspection** | **Untinted, unfiltered** original pixels | Crisp hairline or hollow vector outlines (`fill: none`); subtle selection | High-contrast outer callouts placed **off** the feature boundary | Scale bar, capture time, source, confidence/QA controls outside the ROI | Semi-opaque brand washes, CSS color filters, heavy fills over pixels | No JSON preset (do not force-fit) |

## 3. Do, avoid, and verify — by profile

- **Outdoor / Relief Atlas**
  - Do: keep elevation shading honest (NW light), water masking shadows/contours, routes bright-cased across sunlit rock and dark forest, and full craters/endpoints framed across desktop, portrait, and short landscape.
  - Avoid: baking labels into raster outputs, using wide italic tracking on CJK lake names, or claiming shore-distance water shading is bathymetry.
  - Verify: trace the route across light/dark slopes; confirm endpoints, lakes, and summit stay legible at `1440×900`, `390×844`, and `844×390`.
- **Operations / Monitoring Wall**
  - Do: separate road lightness *above* land on dark bases, reserve amber/red strictly for real exceptions, keep category visible inside the dot while status sits on an outer ring/badge, and use `tabular-nums`.
  - Avoid: inverting a raster tile to fake dark mode, letting healthy high-throughput nodes outshine small exceptions, or putting heavy shadows around popups.
  - Verify: locate the smallest exception node within 2 seconds; check dark-mode zoom buttons, attribution contrast (`>= 4.5:1`), and selected popup readability.
- **Analytical / Thematic Comparison**
  - Do: bind fills, borders, labels, and legend counts to the same class partition; draw boundaries on a separate pane above fills; make `null` / no-data unmistakable with a hatch pattern plus legend entry.
  - Avoid: silently changing breaks during a restyle, implying order with categorical colors, or using strong underlying texture that alters perceived lightness.
  - Verify: compare two adjacent classes and `missing` against the legend; check `deviation` mode centers cleanly on its stated reference (mean/zero).
- **Cultural / City Guide**
  - Do: use distinct hues for unordered categories and consistent area scaling for counts (with a size key); distinguish filtered-out legend rows clearly; keep full venue names and entrance terms (`东门`/`西门`) intact.
  - Avoid: stripping parentheticals that disambiguate doors, making the sidebar wider than needed on desktop, or leaving the mobile sheet open on load.
  - Verify: toggle one category off and back on; confirm both legend state and map markers stay synchronized and mobile selection clears the sheet.
- **Street Navigation / Dispatch**
  - Do: separate active routes from arterial roads via hue + dual-stroke casing, show stop order when the task is sequential, and reserve bottom sheet height on phones before panning.
  - Avoid: routing curves presented as real turn-by-turn directions without stating they are illustrative, or hiding street names needed at busy turns.
  - Verify: trace every turn crossing an arterial road at working zoom; click a southern stop with the mobile sheet expanded.
- **Schematic / Topological Diagram**
  - Do: label the diagram honestly as schematic/not-to-scale when geometry is abstracted, keep line spacing and label orientation rhythmic, and prioritize sequence clarity over geographic fidelity.
  - Avoid: mixing literal distance bars onto distorted coordinates or cluttering corridors with background streets.
  - Verify: follow one line from start to finish across its busiest interchange without losing track of color or station order.
- **Imagery / Field Inspection**
  - Do: preserve original imagery RGB/luminance completely, frame ROIs with hollow strokes, move annotations outside the inspected area, and display acquisition date, scale, and data source.
  - Avoid: darkening or tinting imagery to match UI chrome, hiding missing/cloud-masked regions, or smoothing pixel boundaries.
  - Verify: compare raw imagery pixels vs annotated view inside the ROI — pixel values must match.

## 4. Same data, different scenario (what flips)

When the underlying dataset stays identical but the **reader's task** changes,
only presentation levers should flip — never coordinates, IDs, or class meanings:

| Lever | Ops / Dispatch view | Public / Reader view | District Comparison view |
| --- | --- | --- | --- |
| Primary emphasis | Exceptions (`alert`) & throughput | Landmarks, places, inviting stops | Numeric classes & `missing` hatch |
| Label format | Short name + figure (`江淮大道 1520`) | Full recognizable place/stop name | District name + value / `%` delta |
| Label priority | Selected → `alert` → hub → street | Selected → area/water → stops → streets | One centered badge per polygon |
| Chrome / radius | Compact `4–6px`, mono figures | Roomier `10–12px`, card rows | Clean comparison list + shared key |
| Hidden / quieted | Minor streets at overview; healthy noise | Technical IDs & alarm jargon | Business route/pins suppressed temporarily |

## 5. Cross-genre anti-transfer check

Before finalizing an edit, check these seven questions:

1. Did I carry an **alpine/editorial** look (serif lakes, strong hillshade, warm cream) into a monitoring wall, choropleth, or schematic?
2. Did I carry a **dark console** look (neon accents, glows, mono jargon) into a daylight tourist or print-oriented map?
3. Does the color encoding still match the **data type** (categorical ≠ sequential ≠ diverging, and `missing` stays outside the ramp)?
4. Did I tint or blur **imagery or baked raster tiles** that carry ground truth or embedded labels?
5. Do **all** competing DOM/SVG text labels (district/area captions, place names, road names, POI/site labels) enter **one** shared collision call (`layoutMapLabels` / `placeAtlasLabels`) instead of separate uncoordinated layers?
6. On a phone (`390×844`) with a bottom sheet or card, is `.leaflet-control-scale` moved above the sheet/card or hidden so it cannot collide with the handle text?
7. On a phone (`390×844`) and short landscape (`844×390`), does **this** scenario's main reading order still survive with controls and attribution clear?
