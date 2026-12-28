# 场景化审美决策指南 (Scenario-Based Aesthetic Decision Guides)

已定位问题时只看对应的一行。**先分清地图类型再定审美**：不同业务场景的配色、字体、底图写实度与图例语法差异很大，先看[场景审美档案（7 类核心场景对比）](../scenario-profiles.md)；若需求是「整体更好看」或参考图改造，配合[设计方向与正反例](../design-direction.md)选择主任务，再回来处理下面列出的具体冲突。参数是试验起点，不覆盖项目约束。

## 场景速查矩阵 (Scenario Matrix)

| 场景 | 核心矛盾 | 首要调整策略 | 参考文档 |
| --- | --- | --- | --- |
| **官网大图、山地与湖泊** | 需要看出山脊走向，又不能让路线和地名消失在阴影里 | 对照随包样图；根据数据选择真实高程渲染、已有地形层或纯覆盖物方案 | [alpine-relief.md](alpine-relief.md) |
| **点位密集** | 大量业务圆点在远景重叠挤压，掩盖路网与告警 | 依分辨率阶梯缩放符号半径，增加高对比描边，按指标分级显隐 | [dense-points.md](dense-points.md) |
| **路线与道路混淆** | 业务折线与底图市政路网颜色相近、线宽接近，无法识别 | 构建 Casing（外描边）+ Core（核心线）双层结构，拉开色相差 | [route-road-confusion.md](route-road-confusion.md) |
| **专题面与地名竞争** | 分区统计多边形颜色过深或置于顶层，吞没底图地名 | 下沉多边形层级（矢量）或优化透明度（栅格），为缺失值赋予独立纹理 | [thematic-choropleth-vs-labels.md](thematic-choropleth-vs-labels.md) |
| **中文长标注遮挡** | 名称叠压或缩略后重名 | 保留辨识词，依尺度调整锚点与密度，同时核对碰撞和必留地名 | [chinese-long-labels.md](chinese-long-labels.md) |
| **深色主题对比不足** | 暗底丢失水陆边界或等级难分 | 拉开背景反差，校准顺序色带与图例，柔化刺眼眩光 | [dark-mode-contrast.md](dark-mode-contrast.md) |
| **移动面板和弹窗遮挡** | 手机端底部抽屉吞没南部站点，弹窗气泡盖住被选中的标记 | 垫开垂直偏移量（`offset`），留足 `autoPanPadding`，注入底部安全预留高度 | [mobile-sheet-popup-occlusion.md](mobile-sheet-popup-occlusion.md) |
| **文化设施地图（验证案例）** | 分类数据 + 按量分级，无路线，与配送场景不同 | 分类色板 + graduated symbol；底图克制、标注避让、移动端抽屉，并复用 Skill 自带色差校验 | [cultural-facilities-atlas.md](cultural-facilities-atlas.md) |

## 通用执行原则

1. **不可破坏数据语义**：任何审美调整不得擅自平移坐标、修改数值、合并指标或掩盖异常状态。
2. **区分编辑表面**：静态栅格底图无法单独给某条路改色；矢量样式可编辑底图；DOM 覆盖物负责交互层。
3. **复核改动**：用项目已有测试验证操作，打开同视域前后截图，核实改善和损失。按需参考[视觉验收](../visual-qa.md)。
