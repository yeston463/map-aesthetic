"""Rebuild one regional atlas. Only --fetch may request source tiles."""
import argparse
import gzip
import json
import math
from pathlib import Path
import subprocess
import sys
from urllib.request import Request, urlopen

import mapbox_vector_tile
from PIL import Image
from shapely.geometry import mapping, shape
from shapely.ops import clip_by_rect, transform, unary_union

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'demo' / 'alpine-atlas' / 'data'
Z = 12
# XYZ origin, tile columns and rows, elevation credit. The portrait view
# needs more north/south coverage for the wider Fuji Five Lakes traverse.
REGIONS = {
    'interlaken': (2136, 1443, 5, 6, '© swisstopo'),
    'fuji': (3624, 1612, 5, 9, '出典：国土地理院（基盤地図情報の数値標高モデルを加工）'),
}
AGENT = 'Map-Aesthetic/0.4 (https://github.com/yeston463/map-aesthetic)'


def source(path, url, fetch):
    if not path.exists():
        if not fetch:
            sys.exit(f'Missing {path.name}. Run with --fetch to acquire the example data.')
        with urlopen(Request(url, headers={'User-Agent': AGENT}), timeout=30) as res:
            data = res.read()
        if data.startswith(b'\x1f\x8b'):
            data = gzip.decompress(data)
        path.write_bytes(data)
    return path


def lnglat(x, y):
    return x * 360 / 2**Z - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2*y / 2**Z))))


def kind_for(layer, props):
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


def prepare(cache, x0, y0, cols, rows, fetch):
    cache.mkdir(exist_ok=True, parents=True)
    planet = source(cache / 'planet.json', 'https://tiles.openfreemap.org/planet', fetch)
    url = json.loads(planet.read_bytes())['tiles'][0]
    dem = Image.new('RGB', (cols*512, rows*512))
    areas, features, names = {}, [], {}
    for x in range(x0, x0+cols):
        for y in range(y0, y0+rows):
            tile = source(cache / f'{x}-{y}.webp', f'https://tiles.mapterhorn.com/{Z}/{x}/{y}.webp', fetch)
            with Image.open(tile) as im:
                if im.size != (512, 512) or im.mode != 'RGB':
                    raise ValueError(f'Unexpected DEM: {tile}')
                dem.paste(im, ((x-x0)*512, (y-y0)*512))
            vector = source(cache / f'{x}-{y}.pbf', url.format(z=Z, x=x, y=y), fetch)
            layers = mapbox_vector_tile.decode(vector.read_bytes(), default_options={'y_coord_down': True})
            for layer, data in layers.items():
                size = data['extent']
                for f in data['features']:
                    props = f['properties']
                    if layer in ('place', 'mountain_peak') and props.get('name') and f['geometry']['type'] == 'Point':
                        a, b = f['geometry']['coordinates']
                        if 0 <= a < size and 0 <= b < size:
                            names[props['name']] = [*lnglat(x+a/size, y+b/size), props.get('class'), props.get('ele')]
                    kind = kind_for(layer, props)
                    if not kind:
                        continue
                    # Drop the MVT buffer before merging neighbouring polygons.
                    geom = clip_by_rect(shape(f['geometry']), 0, 0, size, size)
                    if geom.is_empty:
                        continue
                    geo = transform(lambda a, b: lnglat(x+a/size, y+b/size), geom)
                    if kind in ('road', 'minor', 'river'):
                        if geo.geom_type in ('LineString', 'MultiLineString'):
                            features.append(feature(kind, geo))
                    else:
                        areas.setdefault(kind, []).append(geo.buffer(0))
    for kind, geoms in areas.items():
        features.append(feature(kind, unary_union(geoms)))
    dem.save(cache / 'dem.png')
    (cache / 'context.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': features}))
    (cache / 'names.json').write_text(json.dumps(names, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'Vectors from {url}')


def feature(kind, geom):
    return {'type': 'Feature', 'properties': {'kind': kind}, 'geometry': mapping(geom)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--region', choices=REGIONS, default='interlaken')
    parser.add_argument('--fetch', action='store_true', help='download any missing tiles into .tmp/<region>')
    parser.add_argument('--prepare-only', action='store_true', help='prepare the source mosaic and GeoJSON only')
    args = parser.parse_args()
    x, y, cols, rows, credit = REGIONS[args.region]
    cache = ROOT / '.tmp' / args.region
    out = OUTPUT if args.region == 'interlaken' else OUTPUT / args.region
    prepare(cache, x, y, cols, rows, args.fetch)
    if not args.prepare_only:
        bounds = (*lnglat(x, y+rows), *lnglat(x+cols, y))
        subprocess.run([sys.executable, ROOT / 'skills/map-aesthetic/scripts/render_relief.py',
                        cache / 'dem.png', '--bounds', *map(str, bounds), '--encoding', 'terrarium',
                        '--context', cache / 'context.geojson', '--out', out, '--compare',
                        '--credit', f'{credit} via Mapterhorn · © OpenStreetMap contributors via OpenFreeMap'],
                       check=True)
