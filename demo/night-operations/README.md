# 杭州 · 西湖与钱塘江夜间态势（Night Operations）

使用真实高程与真实城市路网水系渲染的深色夜间地形与通道案例，用于替代早期合成方格网的首页夜间案例卡片（`demo/three-directions/` 与 `cases/leaflet-raster/` 仍原样保留供回归评测使用）。

## 数据与诚实边界

- **高程底图**：[Mapterhorn](https://mapterhorn.com/attribution/) z12 Terrarium DEM（EPSG:3857，`1024×1024`，中心约 `16.5 m/px`），离线渲染为「夜间地形」（带 40 m 等高线与冷色调月光晕渲）与「夜间平面」两套深色 WebP 底图。
- **水系、路网与地名**：© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（ODbL 1.0）via [OpenFreeMap](https://openfreemap.org/) / OpenMapTiles。
- **跨江通道**：`data/corridors.geojson` 由 `road` 与钱塘江水域多边形几何相交并聚类提取，仅展示跨度（m）、方向角、平行车道段数和 DEM 岸端高程；**不包含桥名、交通流量、速度或实时告警**。
- **地标高程**：`data/landmarks.geojson` 明确区分 `OSM` 原始高程与 `Mapterhorn DEM` 采样高程。

## 重建资源

基于 `.tmp/westlake/work/` 缓存运行：

```bash
python demo/night-operations/build_assets.py
```
