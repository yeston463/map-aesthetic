#!/usr/bin/env python3
"""Prepare a local DEM mosaic, GeoJSON context and place-name candidates for render_relief.py.

Offline by default: pass --fetch to download missing Mapterhorn Terrarium DEM
tiles and OpenFreeMap vector tiles into --cache. Verify and credit the real
underlying elevation authority (for example swisstopo or GSI Japan) before
publishing any derived map.

Optional dependencies: mapbox-vector-tile, shapely, Pillow.
See scripts/requirements-prepare.txt and references/scenarios/alpine-relief.md.
"""
from __future__ import annotations

import argparse
import gzip
import json
import math
from pathlib import Path
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

MAX_PIXELS = 12_000_000
TILE_PX = 512
AGENT = 'Map-Aesthetic-Skill/0.4'


def mercator(lat: float) -> float:
    return math.asinh(math.tan(math.radians(lat)))


def lnglat(x: float, y: float, zoom: int) -> tuple[float, float]:
    n = 2 ** zoom
    lon = x * 360 / n - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    return lon, lat


def lonlat_to_tile(lon: float, lat: float, zoom: int) -> tuple[int, int]:
    n = 2 ** zoom
    tx = int(math.floor((lon + 180) / 360 * n))
    lat_rad = math.radians(max(-85.051128, min(85.051128, lat)))
    ty = int(math.floor((1 - math.asinh(math.tan(lat_rad)) / math.pi) / 2 * n))
    tx = max(0, min(n - 1, tx))
    ty = max(0, min(n - 1, ty))
    return tx, ty


def validate_bounds(bounds: list[float] | tuple[float, float, float, float]) -> tuple[float, float, float, float]:
    west, south, east, north = bounds
    if not (-180 <= west < east <= 180 and -85.051129 <= south < north <= 85.051129):
        raise ValueError('Expected W S E N bounds without antimeridian wrap')
    if north - south > 5:
        raise ValueError('Use a regional crop spanning at most 5 degrees of latitude')
    return west, south, east, north


def tile_range(bounds: tuple[float, float, float, float], zoom: int) -> tuple[int, int, int, int]:
    west, south, east, north = validate_bounds(bounds)
    if not 0 <= zoom <= 14:
        raise ValueError('Zoom must be between 0 and 14')
    eps = 1e-9
    x0, y0 = lonlat_to_tile(west, north, zoom)
    x1, y1 = lonlat_to_tile(east - eps, south + eps, zoom)
    cols = x1 - x0 + 1
    rows = y1 - y0 + 1
    if cols * TILE_PX * rows * TILE_PX > MAX_PIXELS:
        raise ValueError(
            f'Tile mosaic at z{zoom} ({cols}x{rows} tiles = {cols*TILE_PX}x{rows*TILE_PX} px) '
            f'exceeds the {MAX_PIXELS:,} px cap; lower --zoom or tighten --bounds'
        )
    return x0, y0, cols, rows


def choose_zoom(bounds: tuple[float, float, float, float], max_zoom: int = 12) -> int:
    for zoom in range(max_zoom, -1, -1):
        try:
            tile_range(bounds, zoom)
            return zoom
        except ValueError:
            continue
    raise ValueError('Bounds cannot fit within the pixel cap')


def kind_for(layer: str, props: dict) -> str | None:
    cls = props.get('class')
    if layer == 'water' and cls != 'swimming_pool':
        return 'water'
    if layer == 'waterway' and cls in ('river', 'canal'):
        return 'river'
    if layer == 'landcover':
        return {'wood': 'forest', 'rock': 'rock'}.get(cls)
    if layer == 'landuse' and cls in ('residential', 'industrial', 'retail'):
        return 'urban'
    if layer == 'transportation' and props.get('brunnel') != 'tunnel':
        if cls in ('motorway', 'trunk', 'primary', 'secondary'):
            return 'road'
        if cls in ('minor', 'tertiary'):
            return 'minor'
    return None


def cached_tile_path(cache: Path, zoom: int, x: int, y: int, suffix: str) -> Path:
    preferred = cache / f'{zoom}-{x}-{y}.{suffix}'
    legacy = cache / f'{x}-{y}.{suffix}'
    if legacy.exists() and not preferred.exists():
        return legacy
    return preferred


def fetch_or_read(path: Path, url: str, fetch: bool) -> Path:
    if not path.exists():
        if not fetch:
            raise FileNotFoundError(
                f'Missing cached tile {path.name}. Pass --fetch to download source tiles.'
            )
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            with urlopen(Request(url, headers={'User-Agent': AGENT}), timeout=30) as res:
                data = res.read()
        except (HTTPError, URLError) as exc:
            hint = ' (try --zoom 12 or omit --zoom if Mapterhorn lacks this high zoom)' if '/13/' in url or '/14/' in url else ''
            raise RuntimeError(f'Failed to fetch {url}: {exc}{hint}') from exc
        if data.startswith(b'\x1f\x8b'):
            data = gzip.decompress(data)
        path.write_bytes(data)
    return path


def extract_name(layer: str, props: dict, geom_raw: dict, x: int, y: int, size: int, zoom: int):
    if layer not in ('place', 'mountain_peak', 'water_name'):
        return None
    name = props.get('name')
    if not name:
        return None
    gtype = geom_raw.get('type')
    coords = geom_raw.get('coordinates')
    score = 0.0
    if gtype == 'Point':
        a, b = coords
        score = 1.0
    elif gtype == 'LineString' and len(coords) >= 2:
        pts = [(p[0], p[1]) for p in coords]
        seg_lens = [math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1)]
        total = sum(seg_lens)
        if total <= 0:
            return None
        half = total / 2
        acc = 0.0
        a, b = pts[0]
        for i, seg in enumerate(seg_lens):
            if acc + seg >= half:
                t = (half - acc) / seg if seg else 0.0
                a = pts[i][0] + t * (pts[i + 1][0] - pts[i][0])
                b = pts[i][1] + t * (pts[i + 1][1] - pts[i][1])
                break
            acc += seg
        score = total
    else:
        return None
    if not (0 <= a < size and 0 <= b < size):
        return None
    lon, lat = lnglat(x + a / size, y + b / size, zoom)
    return name, [lon, lat, props.get('class') or layer, props.get('ele')], score


def prepare(
    bounds: tuple[float, float, float, float],
    zoom: int | None,
    cache: Path,
    out: Path,
    fetch: bool,
    planet_json: Path | None = None,
) -> dict:
    try:
        import mapbox_vector_tile
        import numpy as np
        from PIL import Image
        import shapely
        from shapely.geometry import mapping, shape
        from shapely.ops import clip_by_rect, unary_union
    except ImportError as exc:
        raise RuntimeError(
            'Missing optional dependency. Install scripts/requirements-prepare.txt first.'
        ) from exc

    bounds = validate_bounds(bounds)
    z = choose_zoom(bounds) if zoom is None else zoom
    x0, y0, cols, rows = tile_range(bounds, z)
    cache.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)

    planet_file = planet_json or (cache / 'planet.json')
    fetch_or_read(planet_file, 'https://tiles.openfreemap.org/planet', fetch)
    vector_url = json.loads(planet_file.read_bytes())['tiles'][0]

    dem = Image.new('RGB', (cols * TILE_PX, rows * TILE_PX))
    areas: dict[str, list] = {}
    features: list[dict] = []
    names: dict[str, list] = {}
    name_scores: dict[str, float] = {}

    for x in range(x0, x0 + cols):
        for y in range(y0, y0 + rows):
            tile_path = cached_tile_path(cache, z, x, y, 'webp')
            fetch_or_read(tile_path, f'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp', fetch)
            with Image.open(tile_path) as im:
                if im.size != (TILE_PX, TILE_PX) or im.mode != 'RGB':
                    raise ValueError(f'Unexpected DEM tile {tile_path}: expected 512x512 RGB')
                dem.paste(im, ((x - x0) * TILE_PX, (y - y0) * TILE_PX))

            vec_path = cached_tile_path(cache, z, x, y, 'pbf')
            fetch_or_read(vec_path, vector_url.format(z=z, x=x, y=y), fetch)
            layers = mapbox_vector_tile.decode(
                vec_path.read_bytes(), default_options={'y_coord_down': True}
            )
            for layer_name, data in layers.items():
                extent = data['extent']
                for feat in data['features']:
                    props = feat['properties']
                    geom_raw = feat['geometry']
                    entry = extract_name(layer_name, props, geom_raw, x, y, extent, z)
                    if entry:
                        label, record, score = entry
                        if score >= name_scores.get(label, -1.0):
                            names[label] = record
                            name_scores[label] = score
                    kind = kind_for(layer_name, props)
                    if not kind:
                        continue
                    geom = clip_by_rect(shape(geom_raw), 0, 0, extent, extent)
                    if geom.is_empty:
                        continue

                    def to_lonlat(coords, _x=x, _y=y, _ext=extent):
                        lons = (_x + coords[:, 0] / _ext) * 360 / (2 ** z) - 180
                        lats = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (_y + coords[:, 1] / _ext) / (2 ** z)))))
                        return np.column_stack((lons, lats))

                    geo = shapely.transform(geom, to_lonlat)
                    if kind in ('road', 'minor', 'river'):
                        if geo.geom_type in ('LineString', 'MultiLineString'):
                            features.append({'type': 'Feature', 'properties': {'kind': kind}, 'geometry': mapping(geo)})
                    else:
                        areas.setdefault(kind, []).append(geo.buffer(0))

    for kind, geoms in areas.items():
        features.append({'type': 'Feature', 'properties': {'kind': kind}, 'geometry': mapping(unary_union(geoms))})

    mosaic_bounds = (*lnglat(x0, y0 + rows, z), *lnglat(x0 + cols, y0, z))
    dem.save(out / 'dem.png')
    (out / 'context.geojson').write_text(
        json.dumps({'type': 'FeatureCollection', 'features': features}),
        encoding='utf-8',
    )
    (out / 'names.json').write_text(
        json.dumps(names, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )
    meta = {
        'requestedBounds': list(bounds),
        'bounds': list(mosaic_bounds),
        'encoding': 'terrarium',
        'zoom': z,
        'origin': [x0, y0],
        'cols': cols,
        'rows': rows,
        'size': [cols * TILE_PX, rows * TILE_PX],
        'tileCount': cols * rows,
        'vectorSource': vector_url,
        'attributionNote': (
            'Credit the underlying DEM authority served by Mapterhorn (e.g. swisstopo or GSI Japan) '
            'plus © OpenStreetMap contributors via OpenFreeMap.'
        ),
    }
    (out / 'prepare.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return meta


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bounds', type=float, nargs=4, required=True, metavar=('W', 'S', 'E', 'N'))
    parser.add_argument('--zoom', type=int, help='XYZ zoom (0..14); defaults to highest <= 12 within 12 MP')
    parser.add_argument('--cache', type=Path, required=True, help='directory for cached .webp/.pbf tiles')
    parser.add_argument('--out', type=Path, required=True, help='output directory for dem.png/context.geojson/names.json')
    parser.add_argument('--planet-json', type=Path, help='optional local OpenFreeMap planet.json')
    parser.add_argument('--fetch', action='store_true', help='download any missing tiles')
    args = parser.parse_args(argv)
    try:
        meta = prepare(tuple(args.bounds), args.zoom, args.cache, args.out, args.fetch, args.planet_json)
    except (OSError, KeyError, ValueError, RuntimeError) as err:
        parser.error(str(err))
    print(f'Prepared z{meta["zoom"]} ({meta["cols"]}x{meta["rows"]} tiles, {meta["size"][0]}x{meta["size"][1]} px) -> {args.out}')
    print(f'Bounds for render_relief.py: {" ".join(str(v) for v in meta["bounds"])}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
