# [Map Aesthetic · 官网](https://yeston463.github.io/map-aesthetic/)

中文 / English · 静态页面，无需地图密钥。`main` 保存源码，GitHub Pages 从 `gh-pages` 根目录发布。网页运行时的地图、字体、图标、Leaflet 和技能压缩包都由本站提供。

## 预览与发布

在仓库根目录执行，需要 Node.js 22.12+、npm 和 Python 3.10+：

```sh
npm ci
python scripts/build_website.py
python -m http.server 4180 --bind 127.0.0.1 --directory .tmp/preview
```

打开 <http://127.0.0.1:4180/map-aesthetic/>。构建会复制网页与五个演示所需的文件，修正本地演示服务器的 Leaflet 路径，打包并校验当前工作目录中的 `skills/map-aesthetic`。只发布 `.tmp/preview/map-aesthetic/`。不要将预览服务器目录、仓库根目录或 `node_modules` 整体发布。

更新网站、演示或技能后，从干净的 `main` 重新构建。以下命令在一次性发布工作树里替换上次的构建产物；只在 `git worktree add` 成功且构建通过后继续。先检查暂存清单，再提交发布。

```sh
git fetch origin gh-pages
git worktree add --detach .tmp/pages origin/gh-pages
git -C .tmp/pages rm -r .
python -c "import shutil; shutil.copytree('.tmp/preview/map-aesthetic', '.tmp/pages', dirs_exist_ok=True)"
git -C .tmp/pages add -A
git -C .tmp/pages diff --cached --stat
git -C .tmp/pages commit -m "Deploy Map Aesthetic website"
git -C .tmp/pages push origin HEAD:gh-pages
git worktree remove .tmp/pages
```

## 地图与素材来源 / Credits

- 首页两幅图为瑞士因特拉肯周边同一视域的制图示意，路线为虚构示例，不用于导航。地图为独立设计样张，不是对代理运行效果的测量。
- [交互山地路线图](../demo/alpine-atlas/README.md)使用独立渲染的无字底图与可交互覆盖层；`assets/alpine.webp` 为运行截图局部。网站构建直接使用已生成的文件，不重新抓取数据。
- 地形：© [swisstopo, swissALTI3D](https://www.swisstopo.admin.ch/en/height-model-swissalti3d)，经 [Mapterhorn](https://mapterhorn.com/attribution/) 获取。地形渲染使用高程、坡向、等高线及多尺度地形阴影。
- 地物、道路和地名：© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)），首页经 [OpenFreeMap](https://openfreemap.org/) / [OpenMapTiles](https://openmaptiles.org/) 获取。街区样例的底图来源见 [数据说明](../demo/street-atlas/README.md)。
- 其余案例缩略图取自仓库的 [街区配送](../demo/street-atlas-refined/)、[三种视觉方向](../demo/three-directions/)、[城市文化设施](../demo/cultural-atlas/)、[多线路运营](../demo/street-atlas-scene/) 示例。示例站点及业务数据均为虚构。演示采用 [Leaflet](https://leafletjs.com/)（BSD-2-Clause），构建时保留许可证。
- 字体：[Manrope](assets/manrope-license.txt)、[Noto Sans SC](assets/noto-sc-license.txt) 中文子集，均为 SIL OFL 1.1。更改中文文案后可按新增字符更新子集，未包含的文字回退到系统字体。
- 图标：[Phosphor Icons](assets/phosphor-license.txt)（MIT），GitHub 标志来自 [Simple Icons](https://simpleicons.org/)（CC0，商标归原权利人所有）。
