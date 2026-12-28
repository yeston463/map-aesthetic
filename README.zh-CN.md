# Map Aesthetic

[English](README.md) · [详细项目设计](docs/project-design.zh-CN.md)

面向 AI 编程代理的 **Web 地图审美调整 skill**。围绕地图业务用途，协同调整底图、
业务图层、标注、图例、控件和弹窗，并在原项目中落实可验证的工程改动。

**v0.4.0 本地候选版。** [Skill 入口](skills/map-aesthetic/SKILL.md)按任务选读，浏览器检查器现在可在不依赖案例专用 hook 的情况下观测
Leaflet/MapLibre 控件、DOM 标注文字、打开的弹窗、底部面板和样式色板。可运行案例使用 Leaflet 和 MapLibre；Mapbox GL JS 及其他服务商运行环境仍待验证。

![真实浏览器截图：同一组合成数据的前后对照](docs/images/demo-desktop.png)

[夜间主题与选中状态](docs/images/demo-night.png) · [移动端布局](docs/images/demo-mobile.png)

## 项目解决什么问题

地图美化需要同时处理制图与界面：底图应提供方向感，业务数据应成为视觉主体；
远景、工作视图、近景需要不同密度；类别、数值、告警和选中状态需要清楚区分。

先回答四个问题：**第一眼要找到什么？哪些参照不能丢？什么抢了注意力？用哪个操作验收？**

| 任务 | 从哪里开始 | 怎么判断是否有用 |
| --- | --- | --- |
| 整体重设计、参考图对齐 | [设计方向](skills/map-aesthetic/references/design-direction.md) | 用同一处复杂路口或密集区域，比较改动前后的阅读顺序 |
| 官网首页大图、山地路线 | [地形晕渲与标注指南](skills/map-aesthetic/references/scenarios/alpine-relief.md) | 从亮坡追线到暗林，再用手机检查起终点和湖名 |
| 解决一个具体问题 | 直接选[对应场景](skills/map-aesthetic/references/scenarios/README.md)，涉及 SDK 才查对应适配器 | 例如同时比较标注碰撞和关键地名保留情况 |
| 只有截图 | 指出画面中的冲突，区分观察与推断 | 给出改动位置和可复现的验收动作，标明未验证项 |

有源码时在原项目实施。能运行时打开同视域前后截图，实际操作控件，核对地图、图例和面板。
出现退步就调整并复拍。只有需要产出主题 JSON 时才套用[主题契约](skills/map-aesthetic/references/theme-contract.md)。

没有可用密钥时，完成可实施部分，列出所需配置和控制台步骤。

## 覆盖与验证状态

| 地图引擎 | 已提供的适配指导 | 当前运行验证 |
| --- | --- | --- |
| [Leaflet](skills/map-aesthetic/references/adapters/leaflet.md) | 栅格/矢量边界、点线面、pane、控件、生命周期 | 本地合成栅格案例 ([cases/leaflet-raster/](cases/leaflet-raster/)) 与矢量演示；结果见当前验证记录 |
| [ArcGIS JS](skills/map-aesthetic/references/adapters/arcgis.md) | 图层类型、渲染器、标注、矢量底图、UI | 文档覆盖，待目标项目运行验证 |
| [Mapbox GL JS](skills/map-aesthetic/references/adapters/mapbox.md) | 经典样式、Standard 配置与 slots、样式重载 | 文档与[未验证接入示例](cases/mapbox-style/mapbox-gl-variant.js)，非 Mapbox 运行实测 |
| MapLibre GL JS 6.16.0 | 本地 GeoJSON 矢量样式恢复案例 | [本地案例](cases/mapbox-style/)，不证明 Mapbox 兼容 |
| [AMap / 高德](skills/map-aesthetic/references/adapters/amap.md) | 已发布样式、要素显隐、覆盖物、控件 | 文档覆盖，待目标项目运行验证 |
| [Baidu / 百度](skills/map-aesthetic/references/adapters/baidu.md) | 版本识别、个性化样式、覆盖物、兼容设置 | 文档覆盖，待目标项目运行验证 |

“适配器”在本项目中指按需读取的实施指南，项目没有提供跨 SDK 运行时包装器。
普通栅格瓦片中的路网和文字已烘焙进像素，不能通过通用 token 单独改色。

## 可运行改造案例 (Cases)

仓库在 `cases/` 下提供了两个完全独立的本地可运行改造工程：

1. **Leaflet 栅格底图改造案例** ([cases/leaflet-raster/](cases/leaflet-raster/))：
   - 面对**道路与文字不可改色的静态栅格瓦片**，保留底图来源、坐标与数据含义。
   - 比较[基线](cases/evidence/leaflet-baseline-map.png)和[改进图](cases/evidence/leaflet-improved-map.png)：追踪穿过路网的配送线，核对「江岸片区」「新港河」两个必留地名。回归检查同时核对重叠对数和必留地名。
   - 交付基线版本、改进版本、代码补丁 ([IMPROVEMENT.patch](cases/leaflet-raster/IMPROVEMENT.patch))、固定视域前后截图、CIEDE2000 色差度量及探索性变体（瓦片层滤镜与透明度）记录。
2. **MapLibre 本地矢量样式与重载案例** ([cases/mapbox-style/](cases/mapbox-style/))：
   - 基于 Mapbox Style Spec v8，验证底图与业务主次、路线描边、中文地名光晕，以及日夜主题切换（`quiet-analysis` vs `night-operations`）。
   - 借助 [restore.js](cases/mapbox-style/restore.js) 守卫实现 `style.load` 拓扑恢复，验证本 fixture 的八次串行切换、资源数量和选中状态；未测量堆内存或所有监听器。
   - 提供未经真实 SDK 验证的 Mapbox GL JS 接入示例 ([mapbox-gl-variant.js](cases/mapbox-style/mapbox-gl-variant.js)) 与云端配置清单 ([REMAINING_STEPS.md](cases/mapbox-style/REMAINING_STEPS.md))。

在仓库根目录启动本地案例门户（Node 22.12+）：

```sh
npm ci  # 首次运行，安装本地 Leaflet 和 MapLibre 依赖
npm run case:serve
```

在浏览器打开 `http://127.0.0.1:4174/cases/`。首页大图对应的[因特拉肯山地路线图](demo/alpine-atlas/README.md)位于
`http://127.0.0.1:4174/demo/alpine-atlas/`，可在相同视野切换两套本地底图、查看示意路线的九个途经点。
同一服务也可预览[街区配送图](demo/street-atlas/README.md)、
[多线路运营地图](demo/street-atlas-scene/README.md)和[文化设施地图](demo/cultural-atlas/README.md)。执行自动化回归与像素测量：

```sh
npm run case:verify
python scripts/measure_case_pixels.py
```

验证器会自行启动临时本地服务；像素度量需要先安装 Python 开发依赖。
案例回归验证手写实现。[旧版装载记录](output/agent-skill-load-report.md)和[历史对照评估](skills/map-aesthetic/references/evaluation-status.md)均不能证明本版提升了代理的设计效果。

## 场景化审美决策指南

按前端地图高频痛点组织的参考文档位于 [skills/map-aesthetic/references/scenarios/](skills/map-aesthetic/references/scenarios/README.md)：

- [地形晕渲](skills/map-aesthetic/references/scenarios/alpine-relief.md)：按范围准备 DEM 与矢量要素（`prepare_relief.py`），渲染 Web Mercator 底图（`render_relief.py`），并用 `atlas-layout.mjs` 避让路线动态地名。技能 ZIP 内含参考图、全部脚本、视觉/取景规范及可选依赖清单 `requirements-prepare.txt` / `requirements-relief.txt`。
- [点位密集](skills/map-aesthetic/references/scenarios/dense-points.md)：依尺度阶梯化符号半径、加高对比外描边、按业务指标分级筛选。
- [路线与道路混淆](skills/map-aesthetic/references/scenarios/route-road-confusion.md)：双层描边结构（`casingWidthPx > widthPx`）、色相隔离。
- [专题面与地名竞争](skills/map-aesthetic/references/scenarios/thematic-choropleth-vs-labels.md)：图层下沉（slot 机制）、透明度与边界校准、无数据条纹图案隔离。
- [中文长标注遮挡](skills/map-aesthetic/references/scenarios/chinese-long-labels.md)：按尺度避让、保留关键辨识词，避免缩略后重名。
- [深色主题对比不足](skills/map-aesthetic/references/scenarios/dark-mode-contrast.md)：水陆分离、顺序色带与图例方向校准、抑制刺眼眩光。
- [移动面板和弹窗遮挡](skills/map-aesthetic/references/scenarios/mobile-sheet-popup-occlusion.md)：弹窗垂直位移（`offset`）、增大平移安全边距、底部抽屉预留高度。

## 安装 skill

已有 Skill 安装包时，将 ZIP 内的 `map-aesthetic` 文件夹直接解压到下方的技能目录即可。
从源码安装时，先克隆仓库：

```sh
git clone https://github.com/yeston463/map-aesthetic.git
cd map-aesthetic
```

只需复制 `skills/map-aesthetic` 文件夹。使用 skill 本身无需安装
演示项目的 npm 依赖，也无需地图服务账号。

Codex 用户级目录为 `~/.agents/skills/map-aesthetic`，项目级目录为
`<目标项目>/.agents/skills/map-aesthetic`。目录约定来自
[官方说明](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills)。

macOS / Linux，在本仓库中执行：

```sh
mkdir -p ~/.agents/skills
cp -R skills/map-aesthetic ~/.agents/skills/
```

Windows PowerShell，在本仓库中执行：

```powershell
$mapSkillDestination = Join-Path $env:USERPROFILE '.agents\skills'
New-Item -ItemType Directory -Force -Path $mapSkillDestination | Out-Null
Copy-Item -LiteralPath '.\skills\map-aesthetic' -Destination $mapSkillDestination -Recurse
```

已有同名 skill 时先检查差异，再更新。Codex 会自动发现 skill 变化；未显示时
重启。其他支持 Agent Skills 的工具可读取同一 `SKILL.md`，其自动发现机制尚未
在本项目验证。`agents/openai.yaml` 仅提供可选的 Codex UI 元数据。

## 使用方式

```text
请使用 $map-aesthetic 优化当前的配送物流地图。保留现有 SDK、地图源、数据含义与交互。
降低底图视觉噪点，强化主干路线与异常站点，统一图例与弹窗，并验证桌面与移动端在远景、
工作视图与近景下的层级表现。
```

同时支持：视觉审计、参考图审美对齐、日夜主题切换、注记层级梳理、跨 SDK DOM 观测及纯截图诊断。

## 运行演示工程

需要 Node 22.12+ 和 npm。本地演示不发起任何外部网络瓦片请求：

```sh
npm ci
npm run dev
```

在浏览器打开 Vite 打印的本地地址（`http://127.0.0.1:4173/`）。可对比同一套合成数据在
优化前后的视觉表现，切换日夜主题并测试响应式布局。

## 运行项目验证

验证脚本支持 Python 3.10+：

```sh
python -m pip install -r requirements-dev.txt
python scripts/check_project.py
python scripts/check_citations.py --offline
python -m unittest discover -s tests -v
python skills/map-aesthetic/scripts/audit_claims.py
python scripts/package_skill.py
python scripts/verify_skill_package.py
npm run build
npx playwright install chromium
npm run test:browser
npm run test:node
npm run verify:demo
npm run case:verify
python scripts/measure_case_pixels.py
```

主题文件可单独校验：

```sh
python skills/map-aesthetic/scripts/validate_theme.py path/to/theme.json
```

校验器严格检测数据结构、3 对界面对比度、CIEDE2000 色差、缺失值语义隔离、
发散色带奇数对称性及类别绑定一致性。

引用链接独立校验：

```sh
python scripts/check_citations.py --offline   # 校验断言表，不耗费网络
python scripts/check_citations.py             # 联网请求并确认断言文字
```

返回码 2 表示网络阻断，不表示断言通过。

## 目录结构

```text
skills/map-aesthetic/   可安装 skill、参考指南、主题预设、场景指南、主题校验器
cases/                  可独立运行的 Leaflet 栅格案例与 MapLibre 矢量案例工程
demo/                   无凭证依赖的 Leaflet 矢量前后对比演示
docs/                   详细项目设计、验证记录、发布流程与真实运行截图
evals/                  行为评估规范、可执行结果记录与原始对比测试副本
tests/                  主题校验器与安装包独立性测试
tests-browser/          演示工程的端到端浏览器测试
scripts/                项目检查、案例验证与像素度量脚本
.github/                CI 流水线与 GitHub 模板
```

## 贡献与发布

参与贡献请先阅读[贡献指南](CONTRIBUTING.md)、[行为评估用例](evals/cases.md)、
[0.4 验证记录](docs/verification-v0.4.md)以及[发布流程](docs/releasing.md)。
详细演进规划参见[项目设计](docs/project-design.zh-CN.md)。

本项目原创代码基于 MIT 许可证开源。依赖库保留自身许可证；商业地图 SDK 与服务条款保持独立。
详见[第三方声明](THIRD_PARTY.md)。本项目独立于所述商业地图提供商。
