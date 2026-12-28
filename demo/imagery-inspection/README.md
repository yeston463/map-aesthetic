# 无染色底图 / 影像核查工作台（Imagery Inspection）

`demo/imagery-inspection/` 演示 **Imagery / Field Inspection** 场景的审美边界（对应 [scenario-profiles.md](../../skills/map-aesthetic/references/scenario-profiles.md)）：

- 图幅为**真实杭州西湖 / 钱塘江**区域（`data/scene.webp`，896 × 640 px，由 Mapterhorn DEM + OpenFreeMap/OSM 渲染裁切；署名见页面右下角），**严禁染色、加滤镜或降透明**，页面直接读取并展示计算后的 `filter` / `opacity`。
- 核查目标采用空心细框（`fill: false`），标注引出目标框外：`ROI-01 西湖 · 小瀛洲岛岸线`、`ROI-02 北高峰—飞来峰山脊`、`ROI-03 钱塘江主桥跨段`。
- 支持切换「核查框与引线」，点击目标可放大复核；Esc 清除选中。

在仓库根目录执行 `npm run case:serve` 后访问 <http://127.0.0.1:4174/demo/imagery-inspection/>。
