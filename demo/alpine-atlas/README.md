# 山地路线图（因特拉肯 / 富士山）

首页大图的交互版本，支持右上角标题栏下拉切换「因特拉肯」与「富士山」两处区域（`?region=fuji`）。缩放地图、选择站点，再切换「平面底图 / 地形晕渲」，可在同一位置比较路线与地名。两处路线均为虚构或简化示意，不用于导航。

![交互地图局部](../../website/assets/alpine.webp)

在仓库根目录执行 `npm ci`、`npm run case:serve` 后打开 <http://127.0.0.1:4174/demo/alpine-atlas/>（富士山直达 `?region=fuji`）。浏览使用仓库内的 WebP、Leaflet 与字体，无需在线瓦片或 Python。切换区域时保留当前底图模式。按 Tab 到达站点后可用 Enter 或空格选中，Esc 关闭详情。「看全线」恢复总览。

## 从示例迁移到自己的地图

- [渲染器与输入规范](../../skills/map-aesthetic/references/scenarios/alpine-relief.md)：按真实范围生成 `data/layer.json`、无字底图 `relief.webp` 与 `plain.webp`。没有高程时按指南保留原底图，单独改覆盖层。
- [geography.js](geography.js) 与 [fuji.js](fuji.js) 存放 Leaflet 顺序的坐标、站点与分级地名。[atlas.js](atlas.js) 管理取景、图层和交互。换地区时一并调整 `overview()` 的中心、比例、署名及标题。
- [标注模块](../../skills/map-aesthetic/scripts/atlas-layout.mjs) 使用屏幕像素，依次避让控件、站点、路线和已保留的高优先级标签。浏览器回归：先 `npm run build`，再 `npx playwright test tests-browser/alpine-atlas.spec.js`，首次需要 `npx playwright install chromium`。

## 仅重建本例数据时

```sh
python -m pip install -r skills/map-aesthetic/scripts/requirements-relief.txt "mapbox-vector-tile==2.2.0" "shapely>=2,<3"
python scripts/build_relief_demo.py --region interlaken --fetch
python scripts/build_relief_demo.py --region fuji --fetch
```

`--fetch` 下载缺失的高程和矢量瓦片到 `.tmp/<region>/`。缓存齐全后省略该参数即可离线重建；加 `--prepare-only` 仅输出该目录下的 `dem.png`、`context.geojson` 与地名候选 `names.json`。脚本不覆盖人工选取的地名和示意路线。上游瓦片会更新，保留缓存以复用同一批源数据。

- **因特拉肯**：XYZ z12、x 2136–2140、y 1443–1448（30 张 512 px 瓦片，拼为 2560 × 3072）。高程 © [swisstopo, swissALTI3D](https://www.swisstopo.admin.ch/en/height-model-swissalti3d)，经 [Mapterhorn](https://mapterhorn.com/attribution/) 获取，Terrarium 编码。
- **富士山 / 富士五湖**：XYZ z12、x 3624–3628、y 1612–1620（45 张 512 px 瓦片，拼为 2560 × 4608），输出至 `data/fuji/`。高程：出典：[国土地理院](https://service.gsi.go.jp/kiban/app/)（基盤地図情報の数値標高モデルを加工），经 [Mapterhorn](https://mapterhorn.com/attribution/) 获取。
- **共有地物与地名**：岸线、林地、居民地、道路与地名 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)），经 [OpenFreeMap](https://openfreemap.org/) / [OpenMapTiles](https://openmaptiles.org/) 获取。本次构建的 OpenFreeMap 快照为 `20261220_080001_pt`。湖面颜色表示距岸远近，不表示水深。
