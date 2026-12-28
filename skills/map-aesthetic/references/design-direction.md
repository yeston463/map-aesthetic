# Design direction: compose around a decision

Use this for an open brief, a reference image or a critique. The examples below
are design options, not measured results. Pick the closest **reader action**.

## Choose what the reader should notice

Cover the heading and sidebar in the current view. What does the map itself
say? Name the strongest mark, its nearest competitor and one landmark needed
to interpret it. If the reader cannot answer the main question, change that
relationship before polishing cards or typography.

| Reader action | Give the first look to | Keep at second glance | A tempting mistake → a more useful move |
| --- | --- | --- | --- |
| Trace a journey | One continuous path through junctions | Exit names, direction, endpoints | Saturate every road → separate the route at its weakest crossing with a contrasting casing |
| Follow an outdoor route across relief | Cased path and endpoint | Lake axis, pass, town and selected stop | Paint green texture over a basemap → use [real relief or an overlay-only adaptation](scenarios/alpine-relief.md) |
| Dispatch help | Exceptions and the selected incident | Service area, access road, status time | Make every point glow → reserve a distinctive contour and text for exceptions; keep the category visible |
| Compare districts | Adjacent values and the legend that decodes them | Names, borders, missing observations | Give every polygon a heavy edge → use a quiet shared boundary and a separate selection outline |
| Discover places | Recognizable clusters of destinations | Neighborhoods, entrances, distance cues | Copy editorial type onto every pin → keep a distinctive title, then use a compact readable label family on the map |
| Inspect imagery | Original pixels at the feature boundary | Scale, source, confidence | Tint the image for brand coherence → frame the area with an outline and move notes outside it |

For an ambiguous redesign, compare two possible **reading orders** against the
same difficult state. Choose one and say why. No need to build two pages. To
check which visual grammar fits the map's genre — and which moves must **not**
be copied across genres — see [scenario aesthetic profiles](scenario-profiles.md).

## Place the interface using the geography

1. On the baseline, locate dense clusters, route bends, edge targets and quiet
   space. Check another extent before treating a quiet corner as permanently empty.
2. If the list is the starting point for repeated comparisons, dock it and fit
   the working extent to the remaining map. If exploration comes first, keep
   filters compact and reveal details on selection. For a small embedded map,
   let the surrounding page own the title and explanatory text.
3. Test the **occupied** layout. Open the longest result and the legend together.
   If space runs out, relocate secondary notes or put detail in the existing
   sheet. Keep the selected anchor, the context that explains it and attribution
   clear. Moving a camera can be appropriate; moving a feature is not.
4. With a reference, transfer one relationship at a time. A pale base may work
   because names stay dark and the data has a separate accent. On fixed raster
   tiles, try the accent and an isolating stroke; a wash over the whole canvas
   would also mute the names. Compare at the target's actual density.

## Worked contrasts

**Same bike stations, different page.** On a rider's phone, the question is
“Which nearby station has a bike?” Put availability and street approaches
ahead of the operator's brand. Keep zero bikes distinct from unknown status;
use compact counts, a selected outline and a short walking-distance readout.
Test the two nearest stations with the results sheet open. A citywide heatmap
would hide the exact choice.

For a dispatch team using the same feed, the question is “Which corridor needs
rebalancing?” A count on every station makes large docks win even when healthy.
If the feed already supplies a shortage state, emphasize that state across the
corridor, leave normal stations quiet and show the precise count on selection.
If it does not, keep counts and request the business rule rather than inventing
a shortage threshold. Inspect a low-capacity station beside a busy hub.

**Similar names, different doors.** `市民中心（东门）` and `市民中心（西门）` both
become `市民中心` when brackets are stripped. Zero collisions would still send
people to the wrong entrance. Keep `东门` and `西门` attached to their own anchors,
share the parent name only if the relationship is clear, and expose full names
in accessible detail. Check both entrances after zooming out and selecting one.

## Decide whether to keep the edit

Compare the same view without reading the implementation notes. State what became
easier to find, what became harder, and where in the frame that is visible. If
only the palette changed while the same obstruction wins, change placement or
visual weight and inspect again. If the original already served the task better,
keep it. For domain-specific exceptions see [transferable principles](transferable-principles.md).
