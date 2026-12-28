# 无染色影像核查图（Imagery Inspection）

`demo/imagery-inspection/` 演示 **Imagery / Field Inspection** 场景的审美边界（对应 [scenario-profiles.md](../../skills/map-aesthetic/references/scenario-profiles.md)）：

- 影像底图（本地合成示例 `data/scene.png`，由 [generate_scene.py](generate_scene.py) 确定性生成）**严禁染色、加滤镜或降透明**，页面直接读取并展示计算后的 `filter` / `opacity`。
- 核查目标采用空心细框（`fill: false`），标注引出目标框外，云层遮蔽缺失区以虚线框单独表达。
- 支持切换「核查框与引线」，点击目标可放大复核；Esc 清除选中。

在仓库根目录执行 `npm run case:serve` 后访问 <http://127.0.0.1:4174/demo/imagery-inspection/>。
