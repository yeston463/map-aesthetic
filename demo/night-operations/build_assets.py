#!/usr/bin/env python3
"""Build nocturnal Hangzhou West Lake / Qiantang River assets for demo/night-operations.

Reads cached real-world inputs from .tmp/westlake/work/ (created by
skills/map-aesthetic/scripts/prepare_relief.py --fetch):
  - dem.png (Mapterhorn Terrarium RGB)
  - context.geojson (OpenFreeMap / © OpenStreetMap contributors)
  - names.json (OpenFreeMap place/peak/water names)
  - prepare.json (bounds and projection metadata)

Produces compact, self-contained demo assets in demo/night-operations/data/:
  - night-relief.webp (dark sculpted hillshade + water rim + road network)
  - night-flat.webp (flat dark slate + water rim + road network)
  - corridors.geojson (geometric road ∩ Qiantang River crossings, zero fake names/traffic)
  - landmarks.geojson (real West Lake / Qiantang River peaks, islands, districts & water names)
  - layer.json (bounds, dimensions, source attribution, honest disclaimers)
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, label as nd_label
from shapely.geometry import LineString, mapping, shape
from shapely.ops import linemerge, unary_union

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / '.tmp' / 'westlake' / 'work'
OUT = Path(__file__).resolve().parent / 'data'


def mercator(lat: float) -> float:
    return math.asinh(math.tan(math.radians(lat)))


def haversine_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    r = 6_371_000.0
    p1, p2 = math.radians(a[1]), math.radians(b[1])
    dp = p2 - p1
    dl = math.radians(b[0] - a[0])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.asin(math.sqrt(h))


def bearing_deg(a: tuple[float, float], b: tuple[float, float]) -> float:
    p1, p2 = math.radians(a[1]), math.radians(b[1])
    dl = math.radians(b[0] - a[0])
    y = math.sin(dl) * math.cos(p2)
    x = math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)
    return (math.degrees(math.atan2(y, x)) + 360.0) % 360.0


def project(lon: float, lat: float, bounds: list[float], size: tuple[int, int]) -> tuple[float, float]:
    w, s, e, n = bounds
    top = mercator(n)
    span = top - mercator(s)
    return ((lon - w) * size[0] / (e - w), (top - mercator(lat)) * size[1] / span)


def load_dem(path: Path) -> np.ndarray:
    with Image.open(path) as src:
        r, g, b = (np.asarray(band, dtype=np.float32) for band in src.convert('RGB').split())
    return r * 256.0 + g + b / 256.0 - 32768.0


def sample_dem(dem: np.ndarray, lon: float, lat: float, bounds: list[float]) -> float:
    x, y = project(lon, lat, bounds, (dem.shape[1], dem.shape[0]))
    xi = int(min(dem.shape[1] - 1, max(0, round(x))))
    yi = int(min(dem.shape[0] - 1, max(0, round(y))))
    return round(float(dem[yi, xi]), 1)


def rasterize_areas(ctx: dict, bounds: list[float], size: tuple[int, int]) -> dict[str, Image.Image]:
    areas = {k: Image.new('L', size, 0) for k in ('forest', 'urban', 'water')}
    for feat in ctx['features']:
        kind = feat['properties'].get('kind')
        if kind not in areas:
            continue
        geom = feat['geometry']
        gtype, coords = geom['type'], geom['coordinates']
        polys = coords if gtype == 'MultiPolygon' else [coords]
        for polygon in polys:
            area = areas[kind]
            mask = area if len(polygon) == 1 else Image.new('L', size, 0)
            draw = ImageDraw.Draw(mask)
            for idx, ring in enumerate(polygon):
                pts = [project(p[0], p[1], bounds, size) for p in ring]
                draw.polygon(pts, fill=0 if idx else 255)
            if mask is not area:
                area.paste(255, mask=mask)
    return areas


def draw_lines(ctx: dict, kind: str, bounds: list[float], size: tuple[int, int],
               color: tuple[int, int, int, int], width: int) -> Image.Image:
    # Render at 2x then downsample for crisp anti-aliased streets.
    hi = (size[0] * 2, size[1] * 2)
    layer = Image.new('RGBA', hi, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    for feat in ctx['features']:
        if feat['properties'].get('kind') != kind:
            continue
        geom = feat['geometry']
        lines = geom['coordinates'] if geom['type'] == 'MultiLineString' else [geom['coordinates']]
        for line in lines:
            pts = [project(p[0], p[1], bounds, hi) for p in line]
            if len(pts) >= 2:
                draw.line(pts, fill=color, width=width * 2, joint='curve')
    return layer.resize(size, Image.Resampling.LANCZOS)


def hillshade(dem: np.ndarray, mpp: float) -> np.ndarray:
    tone = np.zeros_like(dem)
    for radius, weight in ((0.45, 0.54), (2.4, 0.26), (11.0, 0.20)):
        smooth = gaussian_filter(dem, radius)
        dy, dx = np.gradient(smooth, mpp)
        tone += weight * ((0.76 + 0.7071 * (dx + dy)) / np.sqrt(1.0 + dx * dx + dy * dy) - 0.76)
    tone += 0.25 * np.tanh((dem - smooth) / (mpp * 3.0))
    detail = (dem - gaussian_filter(dem, 1.5)) / mpp
    return np.clip(np.tanh(tone * 1.45) + 0.42 * np.tanh(1.7 * detail), -1.0, 1.0)


def contours(dem: np.ndarray, interval: float) -> np.ndarray:
    smooth = gaussian_filter(dem, 0.85)
    slope = np.hypot(*np.gradient(smooth))
    level = np.rint(smooth / interval)
    dist = np.abs(smooth - level * interval) / np.maximum(slope, 0.001)
    major = (np.rint(level * interval) % (interval * 2) == 0).astype(np.float32)
    # Soft anti-aliased line tapered on very flat plains and steep cliffs.
    fade = np.clip((slope - 0.22) / 0.8, 0.0, 1.0) * np.clip((10.0 - slope) / 5.0, 0.0, 1.0)
    line = np.clip(1.0 - dist / 0.78, 0.0, 1.0) * fade
    return np.clip(line * (0.45 + 0.55 * major), 0.0, 1.0)


def mix(base: np.ndarray, color: list[float], mask: np.ndarray) -> np.ndarray:
    t = np.clip(mask, 0.0, 1.0)[..., None]
    return base * (1.0 - t) + np.asarray(color, dtype=np.float32) * t


def render_base(dem: np.ndarray, areas: dict[str, Image.Image], ctx: dict,
                bounds: list[float], mpp: float, relief: bool) -> Image.Image:
    size = (dem.shape[1], dem.shape[0])
    h, w = dem.shape
    forest = np.asarray(areas['forest'], dtype=np.float32) / 255.0
    urban = np.asarray(areas['urban'], dtype=np.float32) / 255.0
    water = np.asarray(areas['water'], dtype=np.float32) / 255.0

    # Smooth land hypsometry (0..380m around West Lake).
    elev_n = np.clip((dem - 2.0) / 360.0, 0.0, 1.0)
    rgb = np.zeros((h, w, 3), dtype=np.float32)
    rgb[...] = [13.0, 20.0, 27.0]  # deep nocturnal slate ground

    # Subtle urban block tone & deep woodland tint before relief shading.
    rgb = mix(rgb, [19.0, 28.0, 37.0], urban * 0.85)
    rgb = mix(rgb, [13.0, 31.0, 33.0], forest * 0.72)

    if relief:
        # Cool moonlight hypsometric lift on West Lake hills (legible even at card size).
        rgb = mix(rgb, [36.0, 56.0, 72.0], elev_n * 0.92)
        shade = hillshade(dem, mpp)
        lit = np.clip(shade, 0.0, 1.0)
        shd = np.clip(-shade, 0.0, 1.0)
        rgb = mix(rgb, [86.0, 122.0, 144.0], lit * 0.52 * (0.28 + 0.72 * elev_n))
        rgb = mix(rgb, [5.0, 10.0, 15.0], shd * 0.60)
        cline = contours(dem, 40.0) * (1.0 - water)
        rgb = mix(rgb, [94.0, 134.0, 156.0], cline * 0.28)

    # Secondary rivers & canals before main water mask so junctions stay clean.
    river_layer = draw_lines(ctx, 'river', bounds, size, (22, 68, 88, 170), 1)
    # Only give major water bodies (Qiantang River, West Lake, Xianghu) the bright rim;
    # keep tiny Xixi wetland ditches quiet so the NW corner doesn't sparkle noisily.
    labeled, count = nd_label(water > 0.5)
    major_water = np.zeros_like(water)
    if count:
        counts = np.bincount(labeled.ravel())
        keep_ids = np.where(counts >= 450)[0]
        keep_ids = keep_ids[keep_ids != 0]
        major_water = np.isin(labeled, keep_ids).astype(np.float32)

    minor_water = np.clip(water - major_water, 0.0, 1.0)
    major_dist = distance_transform_edt(major_water > 0.5)
    rim = np.exp(-major_dist / 5.0) * major_water
    water_edge = np.clip(1.0 - np.abs(major_dist - 0.95) / 0.85, 0.0, 1.0) * major_water
    shore_glow = np.exp(-distance_transform_edt(major_water <= 0.5) / 2.6) * (1.0 - major_water)

    rgb = mix(rgb, [32.0, 96.0, 120.0], shore_glow * 0.26)
    base_img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    base_img.alpha_composite(river_layer)
    rgb = np.asarray(base_img.convert('RGB'), dtype=np.float32)

    rgb = mix(rgb, [11.0, 38.0, 54.0], minor_water * 0.92)
    rgb = mix(rgb, [11.0, 44.0, 62.0], major_water)
    rgb = mix(rgb, [24.0, 86.0, 112.0], rim * 0.84)
    rgb = mix(rgb, [60.0, 152.0, 182.0], water_edge * 0.88)

    # Crisp restrained urban road grid (cool steel minor, soft silver-slate arterial).
    minor_layer = draw_lines(ctx, 'minor', bounds, size, (52, 72, 88, 128), 1)
    road_casing = draw_lines(ctx, 'road', bounds, size, (18, 28, 38, 190), 2)
    road_core = draw_lines(ctx, 'road', bounds, size, (108, 132, 150, 190), 1)

    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    out.alpha_composite(minor_layer)
    out.alpha_composite(road_casing)
    out.alpha_composite(road_core)
    return out.convert('RGB')


def extract_corridors(ctx: dict, dem: np.ndarray, bounds: list[float]) -> list[dict]:
    water_feats = [shape(f['geometry']) for f in ctx['features'] if f['properties'].get('kind') == 'water']
    water_u = unary_union(water_feats)
    polys = sorted(water_u.geoms if hasattr(water_u, 'geoms') else [water_u], key=lambda g: g.area, reverse=True)
    # Largest polygon is Qiantang River.
    qtr = polys[0].buffer(-0.00008)

    segs = []
    for feat in ctx['features']:
        if feat['properties'].get('kind') != 'road':
            continue
        inter = shape(feat['geometry']).intersection(qtr)
        if inter.is_empty:
            continue
        lines = [inter] if inter.geom_type == 'LineString' else (
            [g for g in inter.geoms if g.geom_type == 'LineString'] if hasattr(inter, 'geoms') else []
        )
        for line in lines:
            cs = list(line.coords)
            if len(cs) >= 2:
                length = sum(haversine_m(cs[i], cs[i + 1]) for i in range(len(cs) - 1))
                if length >= 180:
                    segs.append(line)

    merged = linemerge(segs)
    mlines = [merged] if merged.geom_type == 'LineString' else list(merged.geoms)
    raw = []
    for line in mlines:
        cs = list(line.coords)
        length = sum(haversine_m(cs[i], cs[i + 1]) for i in range(len(cs) - 1))
        if length >= 350:
            mid = line.interpolate(0.5, normalized=True)
            raw.append((length, (mid.x, mid.y), line))

    raw.sort(key=lambda item: item[1][0])
    clusters: list[list[tuple[float, tuple[float, float], LineString]]] = []
    for item in raw:
        placed = False
        for cl in clusters:
            if haversine_m(item[1], cl[0][1]) < 320:
                cl.append(item)
                placed = True
                break
        if not placed:
            clusters.append([item])

    features = []
    for idx, cl in enumerate(clusters, 1):
        best_len, mid, best_line = max(cl, key=lambda x: x[0])
        cs = list(best_line.coords)
        start, end = (cs[0][0], cs[0][1]), (cs[-1][0], cs[-1][1])
        az = round(bearing_deg(start, end))
        ele_a = sample_dem(dem, start[0], start[1], bounds)
        ele_b = sample_dem(dem, end[0], end[1], bounds)
        features.append({
            'type': 'Feature',
            'properties': {
                'id': f'C{idx}',
                'title': f'跨江通道 {idx}',
                'span_m': int(round(best_len)),
                'carriageway_segments': len(cl),
                'bearing_deg': az,
                'mid': [round(mid[0], 5), round(mid[1], 5)],
                'ele_start_m': ele_a,
                'ele_end_m': ele_b,
                'source': 'OSM road ∩ 钱塘江水域几何提取（不含桥名/流量/告警）',
            },
            'geometry': mapping(LineString([(round(x, 6), round(y, 6)) for x, y in cs])),
        })
    return features


def extract_landmarks(names: dict, dem: np.ndarray, bounds: list[float]) -> list[dict]:
    # Curated high-signal geographic anchors from OpenFreeMap names.json.
    keep = {
        # Water & islands (tier 1)
        '西湖': ('water', 1),
        '湘湖': ('water', 2),
        '孤山': ('island', 1),
        '小瀛洲': ('island', 2),
        '湖心亭': ('island', 3),
        '阮公墩': ('island', 3),
        # Major hills/peaks (tier 1-2)
        '北高峰': ('peak', 1),
        '南高峰': ('peak', 1),
        '玉皇山': ('peak', 1),
        '飞来峰': ('peak', 2),
        '宝石山': ('peak', 2),
        '五云山': ('peak', 2),
        '将台山': ('peak', 2),
        '凤凰山': ('peak', 2),
        '天竺山': ('peak', 2),
        '冠山': ('peak', 2),
        # Districts / areas (tier 1-2)
        '西湖区': ('district', 2),
        '上城区': ('district', 2),
        '滨江区': ('district', 2),
        '灵隐': ('place', 2),
        '龙井村': ('place', 2),
        '茅家埠': ('place', 3),
        '南星街道': ('place', 3),
    }
    w, s, e, n = bounds
    features = []
    for name, (role, tier) in keep.items():
        if name not in names:
            continue
        lon, lat, osm_class, ele = names[name]
        if not (w < lon < e and s < lat < n):
            continue
        dem_ele = sample_dem(dem, lon, lat, bounds)
        features.append({
            'type': 'Feature',
            'properties': {
                'name': name,
                'role': role,
                'tier': tier,
                'osm_class': osm_class,
                'ele_m': ele,
                'dem_ele_m': dem_ele,
                'ele_source': 'OSM' if ele is not None else 'Mapterhorn DEM',
            },
            'geometry': {'type': 'Point', 'coordinates': [round(lon, 6), round(lat, 6)]},
        })
    # Add Qiantang River label positioned cleanly on the broad south-east channel.
    features.append({
        'type': 'Feature',
        'properties': {
            'name': '钱塘江',
            'role': 'river',
            'tier': 1,
            'osm_class': 'river',
            'ele_m': None,
            'dem_ele_m': None,
            'ele_source': None,
        },
        'geometry': {'type': 'Point', 'coordinates': [120.194, 30.222]},
    })
    return features


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    prep = json.loads((WORK / 'prepare.json').read_text(encoding='utf-8'))
    bounds = prep['bounds']
    size = tuple(prep['size'])
    top = mercator(bounds[3])
    span = top - mercator(bounds[1])
    mpp = 6_378_137.0 * span / size[1] / math.cosh(top - span / 2.0)

    dem = load_dem(WORK / 'dem.png')
    ctx = json.loads((WORK / 'context.geojson').read_text(encoding='utf-8'))
    names = json.loads((WORK / 'names.json').read_text(encoding='utf-8'))
    areas = rasterize_areas(ctx, bounds, size)

    relief_img = render_base(dem, areas, ctx, bounds, mpp, relief=True)
    relief_img.save(OUT / 'night-relief.webp', 'WEBP', quality=92, method=5)

    flat_img = render_base(dem, areas, ctx, bounds, mpp, relief=False)
    flat_img.save(OUT / 'night-flat.webp', 'WEBP', quality=92, method=5)

    corridors = extract_corridors(ctx, dem, bounds)
    (OUT / 'corridors.geojson').write_text(
        json.dumps({'type': 'FeatureCollection', 'features': corridors}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )

    landmarks = extract_landmarks(names, dem, bounds)
    (OUT / 'landmarks.geojson').write_text(
        json.dumps({'type': 'FeatureCollection', 'features': landmarks}, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )

    meta = {
        'bounds': bounds,
        'size': list(size),
        'projection': 'EPSG:3857',
        'zoom': prep['zoom'],
        'centreMetresPerPixel': round(mpp, 4),
        'contourMetres': 40,
        'relief': 'night-relief.webp',
        'flat': 'night-flat.webp',
        'credit': 'Elevation via Mapterhorn · © OpenStreetMap contributors via OpenFreeMap',
        'note': '跨江通道由 OSM 道路与钱塘江水域几何相交提取；不含桥名、实时交通、流量或告警数据。',
    }
    (OUT / 'layer.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Rendered night-relief.webp, night-flat.webp, {len(corridors)} corridors, {len(landmarks)} landmarks')
    for f in corridors:
        p = f['properties']
        print(f"  {p['id']}: {p['span_m']}m ways={p['carriageway_segments']} bearing={p['bearing_deg']}° mid={p['mid']}")


if __name__ == '__main__':
    main()
