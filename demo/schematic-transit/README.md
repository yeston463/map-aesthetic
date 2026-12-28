# 示意拓扑线网图（Schematic Transit）

`demo/schematic-transit/` 演示 **Schematic / Topological Diagram** 场景的审美选择（对应 [scenario-profiles.md](../../skills/map-aesthetic/references/scenario-profiles.md)）：

- 刻意**移除**真实路网、高程晕渲与距离比例尺，采用平底浅纸色（`#f6f5f0`）与严格 0° / 45° / 90° 拓扑折线。
- 线条使用色盲可辨的 3 组色相 + 同底色跨线隔断（halo），换乘站以双环空心圆突出，文字避开线路与交叉点。
- 明确标注「示意拓扑 · 非按比例 · 合成拓扑示意」。

在仓库根目录执行 `npm run case:serve` 后访问 <http://127.0.0.1:4174/demo/schematic-transit/>。
