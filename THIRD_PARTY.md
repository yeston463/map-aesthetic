# Third-party notices

Original skill instructions, theme tokens, synthetic fixtures, and demo code in
this repository are distributed under the root [MIT license](LICENSE).

The demo imports Leaflet 1.9.4, licensed under BSD-2-Clause. Its copyright notice
and license are retained by the package and copied to the demo's public assets.
The authoritative source is [Leaflet LICENSE](https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE).
The main synthetic demo retains Leaflet attribution and uses no third-party basemap data or tiles.

The [alpine atlas example](demo/alpine-atlas/README.md), its preview and the skill's
`alpine-reference.webp` use elevation © [swisstopo](https://www.swisstopo.admin.ch/en/height-model-swissalti3d)
(Interlaken) and elevation derived from [GSI Japan / 国土地理院](https://service.gsi.go.jp/kiban/app/)
(Mt. Fuji / Fuji Five Lakes, 出典：国土地理院（基盤地図情報の数値標高モデルを加工）),
both via [Mapterhorn](https://mapterhorn.com/attribution/), and features © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
(ODbL 1.0) via [OpenFreeMap](https://openfreemap.org/) / [OpenMapTiles](https://openmaptiles.org/).
The [imagery inspection example](demo/imagery-inspection/README.md) and the
[night operations example](demo/night-operations/README.md) use Hangzhou West Lake /
Qiantang River rasters and features rendered from the same Mapterhorn DEM and
OpenFreeMap / OpenStreetMap sources.
The illustrative routes are fictional or simplified for demonstration. See [website credits](website/README.md) for the fonts and icons.
The optional renderer uses NumPy, SciPy and Pillow; rebuilding the example inputs additionally uses
mapbox-vector-tile and Shapely. The skill archive does not bundle those libraries.

Development tools include Vite (MIT), Playwright (Apache-2.0), PyYAML (MIT), and
jsonschema (MIT). Their packages retain their own notices. Consult the versions
resolved in `package-lock.json` and `requirements-dev.txt` when redistributing them.

Names and references to ArcGIS, Mapbox, AMap, Baidu, and other providers identify
compatibility guidance. Their SDKs and service assets are not bundled here.
Using a provider in another application requires its own permitted SDK, service,
data, and account configuration; this repository grants no rights to those assets.

The local vector case imports MapLibre GL JS 6.16.0 (BSD-3-Clause), which is installed through npm and is not Mapbox GL JS. Pillow is a development dependency used for generated raster assets and screenshot measurements; its package retains its own license notices. CJK system fonts are not bundled; availability and rasterization vary by host.
