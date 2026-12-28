# 官网大图：山地路线与地形晕渲 / Alpine route atlas

遇到「像 Map Aesthetic 官网首页大图」「地形晕渲」「山地路线图」时，先打开这幅随包样张，
再看项目同一尺度的困难位置。样张里的因特拉肯、湖岸和路线属于示例，不作为目标项目的数据。

![因特拉肯：冷绿山体、浅色山脊、青色湖面、暖橙路线与分级地名](../../assets/examples/alpine-reference.webp)

官网原图的缩略参考，路线虚构。高程 © [swisstopo](https://www.swisstopo.admin.ch/en/height-model-swissalti3d)
经 [Mapterhorn](https://mapterhorn.com/attribution/)；地物 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
（ODbL），经 [OpenFreeMap](https://openfreemap.org/)。发布衍生地图时按实际素材保留署名和许可。

## 先找能动的图层

| 项目已具备 | 实施选择 |
| --- | --- |
| 有自有 DEM、地物和可替换的底图槽位 | 用下面的 `render_relief.py` 生成小区域底图，或在既有瓦片管线做同样的处理。点线、标注和选择放在独立图层。 |
| 缺少本地 DEM/地物，但需要地形效果且未禁止联网/锁定服务商 | **允许主动抓取公开免密钥瓦片**：用 `prepare_relief.py --fetch` 拉取并本地缓存 Mapterhorn DEM + OpenFreeMap 矢量瓦片，再经 `render_relief.py` 渲染为本地静态 `relief.webp` / `plain.webp`（运行期不热链第三方瓦片，并核查实际高程署名）。 |
| 已有可控的 hillshade / 等高线 / 矢量样式 | 优先沿用。先调光源和阴影，再压低林地、裸岩、居民地色差。水面盖住晕渲，路桥在水面上，地名在路线之上。不要再叠第二套晕渲。 |
| 只有不可改的栅格，或不允许更换服务商 | 保留瓦片和已有标注。在可控的路线上做实线与外衬，业务点分级，控制重复标签；不要全图加滤镜。 |
| 只有区界、故事点或示意坐标 | 用已有地物建立远近层次。没有真实水面就不画水面，没有高程就不生成等高线。明确还缺什么输入。 |

若是城市配送或专题图，迁移的是**路线连续、参照物清楚、其他信息退后**。告警、分类色或水深已有含义时保留原编码。无需把每张地图变成山地图。

## 按这个顺序做一处试样

1. **构图**：选一段同时经过亮坡、阴坡和城镇的路线。在相同视域保存原图，把起终点、转折和一处定向地名列为必留项。先在折叠/展开面板后的可视区拟合路线，再安排图例。
2. **大地形**：用同一投影拼接高程，再取梯度。西北光，近处细节为主，中、远尺度解释整条山脊。森林用灰绿，向阳坡提亮，阴坡推向蓝绿，避免大片发黑。岩石用浅灰暖白；颜色是地貌提示，不是海拔分级。检查山脊没有看成沟谷。
3. **细节与水面**：在约 13 m/源像素的山区，可从 100 m 等高距、每五条加重一次试起。平坦处或过密时淡出。按矢量水面遮住阴影和等高线，保留岛屿；近岸浅青向湖心蓝绿过渡表示装饰性岸距，不能充当水深。道路用细浅线和弱外衬，避开路线的强调色。
4. **路线**：同一份几何画两次，圆角、圆端。参考图约半尺寸显示时，可从 4–5 CSS px 暖橙 `#f15e34`、总宽 8–9 px 象牙白 `#fffdf2` 外衬起步。亮坡靠色相，暗林靠外衬。途经点小空心圆，终点用尖端锚定的符号；扩大触控区而非整串放大图标。选中再加独立深色外圈。
5. **标注**：先起终点，再湖名、主要聚落、山峰与海拔，最后村名。正文深绿 `#203b32`，小范围浅色光晕。城镇约 18–22 px，沿线 14–16 px，次级 12–14 px；湖名顺水体长轴，保留岸距。中文沿用项目字体，避免把拉丁文斜体和宽字距套到汉字上。山峰高程用已核实的属性，不从色带反推。

## 可执行的区域底图（三步管线）

所有工具都随技能包附带，把 `<skill-dir>` 换成技能解压后的目录。

### 第 1 步：准备 DEM、矢量要素与候选地名（必要时允许抓取公开瓦片）

为达到地形晕渲/官网大图效果，如果项目**缺少本地 `dem.png` / `context.geojson`**，且用户未禁止联网、也未锁定不可替换的商业服务商，**允许主动抓取公开免密钥瓦片**（Mapterhorn Terrarium DEM + OpenFreeMap 矢量瓦片）并本地缓存。使用 [prepare_relief.py](../../scripts/prepare_relief.py)：

```sh
python -m pip install -r <skill-dir>/scripts/requirements-prepare.txt
python <skill-dir>/scripts/prepare_relief.py --bounds 7.73 46.50 8.17 46.86 --cache cache --out work --fetch
```

- **仅在构建准备阶段抓取**：默认离线读 `--cache`，传入 `--fetch` 才下载缺失瓦片。抓取后统一渲染成第 2 步的本地静态 `relief.webp` / `plain.webp`，不要在最终网页运行期热链第三方瓦片服务器。
- 若环境禁网、服务商权限不允许替换底图，或缺少 `mapbox-vector-tile` 且无法安装，再回退到已有底图并列出待执行命令，**不要伪造地形**。
- 省略 `--zoom` 时自动选择 1200 万像素上限内的最高 XYZ 层级（最高 `z12`）。也可指定 `--zoom 12` 与本地 `--planet-json`。
- 输出 `dem.png`（Terrarium 编码，512 px 瓦片拼接）、`context.geojson`（已映射 `forest / rock / urban / water / river / minor / road`，跳过隧道和泳池）、`names.json`（`place / mountain_peak / water_name` 候选点：`[lon, lat, class, ele]`）和 `prepare.json`。
- 若既有 `names.json` 缺少湖名或存在繁简/日文差异，**在离线 Python 里**从 `context.geojson` 的水体多边形用 `scipy.ndimage.distance_transform_edt` 取最大内切圆心（visual center）作为锚点，并对照渲染图核实；**不要把数 MB 的 `context.geojson` 直接拉进浏览器**。
- **署名核查**：Mapterhorn 聚合的是各地区官方 DEM（例如瑞士为 `swisstopo`，日本为 `国土地理院` / GSI，其他地区须查 [Mapterhorn attribution](https://mapterhorn.com/attribution/)），最终 `--credit` **必须写清实际高程来源**以及 `© OpenStreetMap contributors via OpenFreeMap`，不可只写 Mapterhorn。

### 第 2 步：渲染无字地形晕渲底图与平面对照图

工具：[render_relief.py](../../scripts/render_relief.py)。依赖仅在渲染时需要。传入 **第 1 步 `prepare.json` 打印的 `bounds`**（实际瓦片外边界），不要继续沿用裁剪前的请求范围。

```sh
python -m pip install -r <skill-dir>/scripts/requirements-relief.txt
python <skill-dir>/scripts/render_relief.py work/dem.png --encoding terrarium --bounds W S E N --context work/context.geojson --credit "Actual elevation authority via Mapterhorn · © OpenStreetMap contributors via OpenFreeMap" --compare --out atlas
```

- 输入为北向上、方形像素的 **EPSG:3857** 本地拼图。`--bounds` 给像素外边界经纬度 **西 南 东 北**。`terrarium` 是 `R×256+G+B/256−32768`，`terrain-rgb` 是 `(R×65536+G×256+B)/10−10000`。用无损 RGB；不要在解码前缩放、调色或用普通地图截图。`metres` 接受 16/32 位单波段米值。先检查投影、高程单位、NoData 和缺瓦；脚本不读取地理标签、重投影或自动推断缺值。
- `--context` 可省略。传入时用 WGS84 GeoJSON FeatureCollection，坐标 `[经度,纬度]`。`properties.kind`：`forest / rock / urban / water` 对应 Polygon 或 MultiPolygon；`river / minor / road` 对应 LineString 或 MultiLineString。先从真实属性筛选和映射，不要把步道、隧道或虚构路线当公路。只有 DEM 时不会推测水体、森林或道路。
- `--strength 0.8` 可减弱阴影，`--contour 0` 可关闭等高线。局部单幅上限 1200 万像素、纬度跨度 5°、不跨日界线。大区域使用项目瓦片管线：统一高程色阶，给梯度、滤波和岸距计算留足周边数据，裁切后再拼。逐瓦片独立拉伸会产生接缝。
- 输出 `layer.json`、`relief.webp`，加 `--compare` 得到同域 `plain.webp`。这两幅图都不烧录文字或业务数据。

### 第 3 步：叠加可交互路线、分级图钉与动态标注

在支持的 Leaflet Web Mercator 地图里，底图与双层路线接法如下；其他引擎按其版本和投影转换角点。已存在的底图仅在有权替换时切换。

```js
const meta = await (await fetch('atlas/layer.json')).json();
const [w, s, e, n] = meta.bounds;
const bounds = L.latLngBounds([s, w], [n, e]);
const base = {
  relief: L.imageOverlay(`atlas/${meta.relief}`, bounds, { opacity: 1, pane: 'tilePane', interactive: false }).addTo(map),
  plain: L.imageOverlay(`atlas/${meta.plain}`, bounds, { opacity: 0, pane: 'tilePane', interactive: false }).addTo(map),
};
// routeLatLngs is the project's existing [lat, lng] path.
const style = { lineCap: 'round', lineJoin: 'round', interactive: false, smoothFactor: 0 };
const casing = L.polyline(routeLatLngs, { ...style, color: '#fffdf2', weight: 9 }).addTo(map);
const core = L.polyline(routeLatLngs, { ...style, color: '#f15e34', weight: 5 }).addTo(map);
```

保留原路线的交互命中层；若原路线已负责点击，直接复用为核心线，只增加底衬。切换 `plain / relief` 时只改两张底图 `opacity`、`casing` 透明度、`data-mode` 样式与 `core` 颜色，**保持同一相机、同一路线几何和同一选中站点**。限定图幅或为越界准备原底图，核对至少两个相距较远的已知点，检查署名链接。

## 配套视觉令牌与 CSS 规范

为了让独立项目直接对齐样张的层级与印刷感，而不是退回默认 Leaflet 样式，按下列令牌与规则落地（外壳随系统深浅色切换，地图印刷色独立于外壳主题）：

```css
:root { --paper: #fafbf7; --ink: #142f29; --muted: #4e655e; --rule: #dce6e0; --switch: #eaf1eb; --route: #f15e34; }
@media (prefers-color-scheme: dark) {
  :root { --paper: #142e28; --ink: #f3f9f3; --muted: #c0d5cc; --rule: #49615b; --switch: #28483d; }
}
body { margin: 0; height: 100dvh; display: grid; grid-template-rows: auto minmax(0, 1fr); }
main { position: relative; isolation: isolate; min-width: 0; }
#map { position: absolute; inset: 0; background: #dbe6d9; z-index: 0; }
button[aria-pressed="true"] { color: #f9fdf8; background: #006955; }
.map-label {
  position: absolute; width: max-content; white-space: nowrap; text-align: center;
  color: #203b32; font-size: 14px; font-weight: 750; line-height: 1.2;
  -webkit-text-stroke: 3.4px #fffef0; paint-order: stroke fill;
  text-shadow: 0 1px 3px #fffef0; transform: translate(-50%, -50%); pointer-events: none;
}
.city { font-size: clamp(20px, 1.94vw, 40px); font-weight: 800; letter-spacing: -.025em; -webkit-text-stroke-width: max(4px, .18em); }
.stop-name { font-size: clamp(16px, 1.25vw, 26px); font-weight: 800; -webkit-text-stroke-width: max(3.4px, .2em); }
.summit { font-size: clamp(20px, 1.8vw, 36px); font-weight: 800; letter-spacing: .1em; -webkit-text-stroke-width: .2em; }
.summit small { display: block; font-size: .58em; font-weight: 750; -webkit-text-stroke-width: 3px; }
.peak { font-size: clamp(13px, .95vw, 19px); }
.peak small { display: block; font-size: .85em; font-weight: 700; }
/* 拉丁湖名用斜体衬线+宽字距；中文/日文湖名改为正体衬线+窄字距，避免歪斜和散字 */
.lake { color: #08566a; font: italic 600 clamp(16px, 1.65vw, 34px)/1.3 Georgia, serif; letter-spacing: .15em;
  transform: translate(-50%, -50%) rotate(var(--angle, 0deg)); -webkit-text-stroke: 2px #d6faf4bb; }
.lake.cjk { font: 700 clamp(14px, 1.15vw, 22px)/1.3 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'Hiragino Mincho ProN', 'SimSun', serif; letter-spacing: .04em;
  color: #074b5a; -webkit-text-stroke: 3px #e9faf4; }
.waypoint { display: grid; place-items: center; border-radius: 50%; }
.waypoint::before { content: ''; box-sizing: border-box; background: #fffdf5; width: var(--ring-size); height: var(--ring-size);
  border: max(3px, var(--ring-size) * .21) solid var(--route); border-radius: 50%; box-shadow: 0 0 0 2px #fffdf5, 0 1px 6px #43221577; }
.waypoint.finish::before { position: absolute; bottom: 50%; margin-bottom: calc(var(--pin-size) * .21);
  width: var(--pin-size); height: var(--pin-size); border-width: calc(var(--pin-size) * .34);
  border-radius: 50% 50% 50% 0; transform: rotate(-45deg); }
.waypoint[aria-pressed="true"]::before, .waypoint:hover::before {
  box-shadow: 0 0 0 2px #fffdf5, 0 0 0 5px #183931, 0 1px 12px #193b3266;
}
#map[data-mode="plain"] { --route: #657d99; }
#map[data-mode="plain"] .map-label { color: #556065; font-weight: 600; -webkit-text-stroke-width: 2px; letter-spacing: 0; }
```

- 用 `paint-order: stroke fill` 保证白边画在字芯下方，不啃噬细笔画；`text-shadow` 只作柔边收口。`fetch('atlas/layer.json')` 需要本地 HTTP 服务预览，`file://` 会被 CORS 拦截。
- 详情卡片 `.key` 桌面/竖屏放左下（`bottom: 28px; left: 22px`），矮横屏（`@media (max-height: 520px) and (orientation: landscape)`）移到左上（`top: 10px; bottom: auto; left: 10px`）并隐藏比例尺。**手机竖屏若底卡较宽或较高，同步把 `.leaflet-control-scale` 抬高到底卡上方**（或隐藏），防止比例尺边缘被底卡压住。
- 图钉使用原生可聚焦元素并加 `L.DomEvent.disableClickPropagation`（若在 `DivIcon` 里放 `<button>`，外层 marker 设 `keyboard: false` 避免双 Tab 焦点）。自定义标签 pane 建议 `zIndex` 介于 `overlayPane`（400）与 `markerPane`（600）之间或高于路线但 `pointer-events: none`。
- 途经点 `iconSize: [36, 36]` 保留触控命中区；视觉环宽和终点水滴针随 `mpp` 缩放：`stroke = Math.min(9, Math.max(3.5, 9 * meta.centreMetresPerPixel / mpp))`，`--pin-size = Math.max(35, stroke * 8)`，`--ring-size = Math.max(12, stroke * 3.2)`。

## 取景、尺度预算与独立标注避让

适合少量可控 DOM/SVG 标注。大量点优先用引擎原生碰撞。将 [atlas-layout.mjs](../../scripts/atlas-layout.mjs) 放到项目模块路径，按优先级传入标注，**所有坐标均为相对地图可视区的 CSS 像素**。带 `translate(-50%,-50%) rotate(var(--angle))` 的标注必须调用 `placeAtlasLabels` 并写入 `left/top`（`layoutMapLabels` 会覆盖 `style.transform`，仅适用于不旋转的嵌套父子标注）。

```js
// 1. 先按路线（及需同框的主峰/核心湖泊）初始化期望视野，再独立计算覆盖底图的最小缩放。
//    矮横屏下 floor 会限制缩出幅度，用连续安全边距优先保住路线上下沿与左上卡片净空。
const span = map.project(bounds.getSouthEast(), 0).subtract(map.project(bounds.getNorthWest(), 0));
const floor = map.getScaleZoom(Math.max((width + 4) / span.x, (height + 4) / span.y), 0);
map.setMinZoom(floor);
const frameBounds = L.latLngBounds(route).extend(featuredAnchors); // 路线 + 主峰/湖泊
const fitZoom = map.getBoundsZoom(frameBounds, false, [48, 48]);
const zoom = Math.max(floor, fitZoom);
const centre = map.project(frameBounds.getCenter(), zoom);
const routeBounds = L.latLngBounds(route);
const top = map.project(routeBounds.getNorthEast(), zoom).y;
const bottom = map.project(routeBounds.getSouthWest(), zoom).y;
const topSafe = height < 460 && width >= height ? 66 : 28;
const bottomSafe = width < height ? 92 : Math.min(70, height * 0.14);
const topPad = Math.max(24, Math.min(topSafe, height - bottomSafe - (bottom - top)));
centre.y = Math.max(centre.y, bottom - height / 2 + bottomSafe);
centre.y = Math.min(centre.y, top + height / 2 - topPad);
map.setView(map.unproject(centre, zoom), zoom, { animate: false });
```

```js
import { placeAtlasLabels } from './atlas-layout.mjs';
// Each label: {id, x, y, w, h, offsets: [[0,-32], [0,32], [60,0]]}.
const placed = placeAtlasLabels(labels, {
  width, height, padding: 6,
  obstacles: boxes, // {left, top, right, bottom}: controls, pins and open panels
  segments: projected.slice(1).map((p, i) => [projected[i], p]) // each point: {x, y}
});
```

- **优先级与预算**：把主峰、起点/终点、全部主要湖泊、核心城镇排在最前；按地面分辨率控制展示上限（如 `mpp > 32 ? 23 : mpp > 16 ? 33 : labels.length`）。
- **特殊候选偏移**：
  - `summit`（如火山口/主峰）：留出山顶净空 `gap = Math.max(14, 650 / mpp)`，尝试上下左右四个方向避免盖住火山口。
  - 水平湖名（`angle === 0`）：先沿中心及小幅偏移尝试 `[0, .9, 1.7, 2.5]`（`sign` 避开终点一侧），再追加 `[-.65*w, 0], [-.65*w, sign*.45*h], [.65*w, 0]`，确保横屏靠近终点图钉或署名栏时仍能落在开阔湖面。
  - 旋转湖名（`angle != 0`）：仅沿湖泊长轴 `slope = Math.tan(angle * Math.PI / 180)` 平移 `[0, -.12*w, .12*w]`。
  - 终点：水滴针由 `-45deg` 旋转方块构成，向锚点上方伸出约 `1.42 × pinSize`，障碍盒上沿至少留 `1.45 * pinSize`，标签候选优先避开其正上方与正下方。
  - 若湖名与同岸路线/站点名冲突，为小湖和站点提供更宽的径向/岸外候选偏移（例如 `[±(w/2+18), ±(h/2+16)]`），并检查手机窄屏下中文湖名宽于湖面的可读性。
- **选中避让**：`revealSelected()` 只扣减与当前选中点同一纵向列（`x ± side`）相交的 `.leaflet-control` / `.key` 高度，再用 `map.panInside(..., { animate: false })` 把图钉移入可视区；支持 `Tab` + `Enter/Space`、上一站/下一站和 `Esc` 清除选中。
- `x,y` 是固定地理锚点的投影，`w,h` 是字体加载后（`await document.fonts.ready`）含旋转的实际外接框。缩放、拖拽结束、字号或面板改变后重排；Leaflet 的容器坐标转回 pane 时使用 `containerPointToLayerPoint`。若必留名消失，先为它增加可读的候选位置并重测，不能把零碰撞当成通过。

## 验收

隐藏业务层，核对岸线、山脊、河口和道路是否对齐；打开业务层，在明暗交界逐段追线。至少检查以下视口并**实际打开截图查看**：

1. **桌面总览（如 `1440×900`）**：主体地标（如主峰/湖泊/起终点）和核心路线清楚，无标签压线、无重叠、无裁切。
2. **手机竖屏（`390×844`）**：起终点和必留地名完整，点击边缘站或终点后图钉与底栏卡片清晰同步、无遮挡。
3. **矮横屏（`844×390`）**：路线上下沿不越界，左上卡片不遮挡任何途经点，关键湖名/地标无裁切。
4. **缩放与底图切换**：放大一级后核对路线对齐与署名完整；相同中心、比例和选中状态下切换 `plain / relief`，确认路线 `d` 几何、图钉位置与 `aria-pressed` 选中状态完全不变，且无外部请求或控制台错误。

报告真实检查结果、实际渲染截图和仍缺的层，不能用样图代替项目截图。
