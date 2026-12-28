#!/usr/bin/env python3
"""Paint a local north-up Web Mercator DEM and optional WGS84 context as a map base.

Requires numpy, scipy and Pillow. No tile requests. Keep routes and labels live
in the map SDK. See references/scenarios/alpine-relief.md for the input contract.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy.ndimage import distance_transform_edt, gaussian_filter


def mercator(lat):
    return math.asinh(math.tan(math.radians(lat)))


class Frame:
    def __init__(self, bounds, size):
        self.bounds = west, south, east, north = bounds
        self.size = w, h = size
        if not (-180 <= west < east <= 180 and -85.051129 <= south < north <= 85.051129):
            raise ValueError('Expected west south east north without antimeridian wrap')
        self.top = mercator(north)
        self.span = self.top - mercator(south)
        self.sx = w / (east - west)
        self.sy = h / self.span
        if not 0.98 < math.radians(east-west) * self.sy / w < 1.02:
            raise ValueError('Bounds and DEM aspect disagree: supply square Web Mercator pixels')
        # This renderer is for local sheets, not a latitude-spanning global grid.
        if north - south > 5:
            raise ValueError('Use a regional crop spanning at most five degrees of latitude')
        self.mpp = 6378137 * self.span / h / math.cosh(self.top - self.span/2)

    def project(self, line):
        points = []
        for lon, lat, *_ in line:
            if not (-180 <= lon <= 180 and -85.051129 <= lat <= 85.051129):
                raise ValueError('Context must use WGS84 longitude, latitude')
            points.append(((lon - self.bounds[0]) * self.sx, (self.top - mercator(lat)) * self.sy))
        return points


def elevation(path, encoding):
    with Image.open(path) as src:
        if min(src.size) < 3 or src.width * src.height > 12_000_000:
            raise ValueError('Use a DEM mosaic of at most 12 MP and at least 3 pixels per side')
        if encoding == 'metres':
            if src.mode not in ('I', 'F', 'I;16', 'I;16L', 'I;16B'):
                raise ValueError('Metres requires a single-band 16-bit integer or 32-bit numeric raster')
            dem = np.asarray(src, dtype=np.float32)
        else:
            if src.mode != 'RGB' or src.format == 'JPEG':
                raise ValueError('Use lossless RGB elevation data without alpha or missing tiles')
            r, g, b = (np.asarray(band, dtype=np.float32) for band in src.split())
            if encoding == 'terrarium':
                dem = r * 256 + g + b / 256 - 32768
            else:
                dem = (r * 65536 + g * 256 + b) / 10 - 10000
    if not np.isfinite(dem).all() or dem.min() < -12000 or dem.max() > 10000:
        raise ValueError('Invalid elevation range: verify encoding, units and NoData before rendering')
    return dem


def context_layers(path, frame):
    areas = {k: Image.new('L', frame.size) for k in ('forest', 'rock', 'urban', 'water')}
    lines = {k: [] for k in ('river', 'minor', 'road')}
    if path:
        collection = json.loads(path.read_text(encoding='utf-8'))
        if collection['type'] != 'FeatureCollection':
            raise ValueError('Context must be a GeoJSON FeatureCollection')
        for feature in collection['features']:
            kind = feature['properties']['kind']
            geom = feature['geometry']
            name, coords = geom['type'], geom['coordinates']
            if kind in lines and name in ('LineString', 'MultiLineString'):
                for line in coords if name == 'MultiLineString' else [coords]:
                    lines[kind].append(frame.project(line))
            elif kind in areas and name in ('Polygon', 'MultiPolygon'):
                for polygon in coords if name == 'MultiPolygon' else [coords]:
                    # Mask holes on this polygon only: a separate island inside
                    # a hole must survive regardless of GeoJSON feature order.
                    area = areas[kind]
                    mask = area if len(polygon) == 1 else Image.new('L', frame.size)
                    draw = ImageDraw.Draw(mask)
                    for i, ring in enumerate(polygon):
                        draw.polygon(frame.project(ring), fill=0 if i else 255)
                    if mask is not area:
                        area.paste(255, mask=mask)
            else:
                raise ValueError(f'Unsupported context: {kind} / {name}')
    return areas, lines


def light(dem, mpp):
    # Array rows increase southward. With light from the upper left, terrain
    # rising to the east or south faces the light. Keep a level plain neutral.
    tone = np.zeros_like(dem)
    for radius, weight in ((.42, .58), (2.5, .24), (12, .18)):
        smooth = gaussian_filter(dem, radius)
        dy, dx = np.gradient(smooth, mpp)
        tone += weight * ((.76 + .7071 * (dx + dy)) / np.sqrt(1 + dx*dx + dy*dy) - .76)
    # Broad concavities stay cool even on a locally sunlit slope.
    tone += .26 * np.tanh((dem - smooth) / (mpp * 3))
    # Local ridge detail survives display at half the source resolution.
    detail = (dem - gaussian_filter(dem, 1.5)) / mpp
    return np.tanh(tone * 1.42) + .44 * np.tanh(1.85 * detail)


def contours(dem, interval):
    if not interval:
        return np.zeros_like(dem)
    smooth = gaussian_filter(dem, .8)
    slope = np.hypot(*np.gradient(smooth))  # metres per pixel normal to the contour
    level = np.rint(smooth / interval)
    distance = abs(smooth - level * interval) / np.maximum(slope, .001)
    # Taper away in flat valleys and where neighbouring lines would merge.
    weight = np.minimum(1, 2*slope) * np.clip(2 - 6*slope/interval, 0, 1)
    return np.maximum(0, 1-distance) * weight * np.where(level % 5 == 0, .28, .145)


def land(dem, frame, areas, strength, interval):
    tone = light(dem, frame.mpp) * strength
    ink = contours(dem, interval)
    forest, rock, urban = (np.asarray(areas[k].filter(ImageFilter.GaussianBlur(.7)), dtype=np.float32)/255
                           for k in ('forest', 'rock', 'urban'))
    low, high = np.percentile(dem, [5, 97])
    height = np.clip((dem - low) / max(high-low, 100), 0, 1)
    # Relative height is a tint, not a classified elevation legend. Blend
    # toward different pigments on each side of the neutral midtone.
    bands = []
    for valley, ridge, wood, stone, town, shade, sun, line in (
        (185, 255, 115, 241, 249, 16, 88, 73),
        (210, 250, 165, 237, 239, 61, 66, 91),
        (172, 226, 135, 216, 214, 55, 62, 72),
    ):
        c = valley + height * (ridge-valley)
        c += forest * (wood-c)
        c += rock * (stone-c) * .8
        c += urban * (town-c) * .92
        # Lift high rock faces out of the deep valley shadow range.
        c += np.minimum(0, tone) * (c-shade) * (1 - .67 * height) + np.maximum(0, tone) * sun
        c = np.clip(c, 0, 255)
        c += ink * (line-c)
        bands.append(Image.fromarray(c.astype(np.uint8)))
    return Image.merge('RGB', bands)


def paint_context(base, areas, lines, mpp, refined):
    if not refined:
        for k, color in [('forest', '#d2ddd5'), ('rock', '#dfe4e0'), ('urban', '#dddeda')]:
            base.paste(color, mask=areas[k])
    water = areas['water']
    if water.getbbox():
        blue = '#baccd4'
        if refined:
            # Hue encodes distance from a mapped shore, never bathymetry.
            mask = np.asarray(water) != 0
            reach = np.clip(mpp * distance_transform_edt(mask) / 1000, 0, 1) if not mask.all() else 1.
            reach = np.broadcast_to(reach, mask.shape)
            ramp = Image.fromarray((255 * np.sqrt(reach)).astype(np.uint8))
            blue = ImageOps.colorize(ramp, '#a9ece3', '#18a2b1', mid='#60cecf')
        base.paste(blue, mask=water.filter(ImageFilter.GaussianBlur(.55)))
    # A single road mask per level keeps casings from cutting through junctions.
    for kind, width, color, opacity in (
        ('river', 2, '#49b4bd' if refined else '#a9c0cd', 220),
        ('minor', 1, '#fffdf0', 165), ('road', 5, '#8d9078' if refined else '#bfc6c2', 150),
        ('road', 3, '#fff9e6' if refined else '#ffffff', 245),
    ):
        mask = Image.new('L', base.size)
        draw = ImageDraw.Draw(mask)
        for pts in lines[kind]:
            draw.line(pts, fill=opacity, width=width, joint='curve')
        base.paste(color, mask=mask.filter(ImageFilter.GaussianBlur(.6)))
    return base


def render(args):
    dem = elevation(args.dem, args.encoding)
    frame = Frame(args.bounds, dem.shape[::-1])
    areas, lines = context_layers(args.context, frame)
    base = land(dem, frame, areas, args.strength, args.contour)
    args.out.mkdir(exist_ok=True, parents=True)
    meta = {'bounds': args.bounds, 'size': frame.size, 'projection': 'EPSG:3857',
            'centreMetresPerPixel': round(frame.mpp, 4), 'contourMetres': args.contour,
            'credit': args.credit, 'relief': 'relief.webp'}
    paint_context(base, areas, lines, frame.mpp, True).save(args.out / meta['relief'], quality=92, method=5)
    if args.compare:
        meta['plain'] = 'plain.webp'
        flat = Image.new('RGB', frame.size, '#ecefec')
        paint_context(flat, areas, lines, frame.mpp, False).save(args.out / meta['plain'], quality=92, method=5)
    (args.out / 'layer.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dem', type=Path)
    parser.add_argument('--encoding', choices=['terrarium', 'terrain-rgb', 'metres'], required=True)
    parser.add_argument('--bounds', type=float, nargs=4, required=True, metavar=('W', 'S', 'E', 'N'))
    parser.add_argument('--credit', required=True, help='source attribution for the layer manifest')
    parser.add_argument('--context', type=Path, help='WGS84 GeoJSON with properties.kind')
    parser.add_argument('--out', type=Path, required=True, help='output directory')
    parser.add_argument('--strength', type=float, default=1, help='shading strength, 0 to 1.5')
    parser.add_argument('--contour', type=float, default=100, help='contour interval in metres; 0 disables')
    parser.add_argument('--compare', action='store_true', help='also export a flat reference base')
    args = parser.parse_args()
    if not 0 <= args.strength <= 1.5 or not 0 <= args.contour <= 10000 or not args.credit.strip():
        parser.error('Check --strength (0..1.5), --contour (0..10000) and nonempty --credit')
    try:
        render(args)
    except (OSError, KeyError, ValueError, TypeError) as err:
        parser.error(str(err))
    print(f'Wrote {args.out / "layer.json"}')


if __name__ == '__main__':
    main()
