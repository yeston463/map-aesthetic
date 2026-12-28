"""Geographic checks for the optional, offline map base renderer."""
from argparse import Namespace
import importlib.util
import json
import math
from pathlib import Path
import tempfile
import unittest

import numpy as np
from PIL import Image

SCRIPT = Path(__file__).resolve().parents[1] / 'skills/map-aesthetic/scripts/render_relief.py'
spec = importlib.util.spec_from_file_location('render_relief', SCRIPT)
relief = importlib.util.module_from_spec(spec)
spec.loader.exec_module(relief)


class ReliefTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.work = Path(temporary.name)

    def test_known_elevation_encodings_and_missing_data(self):
        path = self.work / 'dem.png'
        for encoding, rgb, metres in [('terrarium', (129, 44, 128), 300.5),
                                      ('terrain-rgb', (1, 134, 147), -1.3)]:
            Image.new('RGB', (8, 8), rgb).save(path)
            np.testing.assert_allclose(relief.elevation(path, encoding), metres, atol=.001)
        Image.new('RGB', (8, 8), (0, 0, 0)).save(path)
        with self.assertRaisesRegex(ValueError, 'NoData'):
            relief.elevation(path, 'terrarium')
        with self.assertRaisesRegex(ValueError, 'aspect'):
            relief.Frame([0, 60, 1, 61], (100, 100))

    def test_northwest_light_and_no_contours_on_level_ground(self):
        y, x = np.indices((40, 40), dtype=np.float32)
        for ramp in (x, y):
            self.assertGreater(relief.light(ramp, 1)[20, 20], 0)
            self.assertLess(relief.light(-ramp, 1)[20, 20], 0)
        flat = np.full_like(x, 600)
        self.assertFalse(relief.contours(flat, 100).any())
        self.assertFalse(relief.light(flat, 10).any())

    def test_export_same_extent_water_islands_and_road(self):
        dem = self.work / 'metres.tif'
        Image.fromarray(np.full((128, 128), 560, dtype=np.uint16)).save(dem)
        # Northern lake with a dry island and a road on the southern bank.
        ring = [[-.04, .01], [.04, .01], [.04, .04], [-.04, .04], [-.04, .01]]
        island = [[-.01, .02], [-.01, .03], [.01, .03], [.01, .02], [-.01, .02]]
        context = self.work / 'context.geojson'
        context.write_text(json.dumps({'type': 'FeatureCollection', 'features': [
            {'type': 'Feature', 'properties': {'kind': 'water'},
             'geometry': {'type': 'Polygon', 'coordinates': [ring, island]}},
            {'type': 'Feature', 'properties': {'kind': 'road'},
             'geometry': {'type': 'LineString', 'coordinates': [[-.04, -.025], [.04, -.025]]}},
        ]}))
        bounds = [-.05, -.05, .05, .05]
        relief.render(Namespace(dem=dem, encoding='metres', context=context,
                      bounds=bounds, strength=1, contour=100, credit='fixture', compare=True, out=self.work))
        meta = json.loads((self.work / 'layer.json').read_text())
        self.assertEqual(meta['bounds'], bounds)
        self.assertTrue(math.isclose(meta['centreMetresPerPixel'], 86.968, abs_tol=.01))
        for style in ('relief', 'plain'):
            with Image.open(self.work / meta[style]) as layer:
                self.assertEqual(layer.size, (128, 128))
                pixels = np.asarray(layer, dtype=int)
                self.assertGreater(pixels[32, 32, 2] - pixels[32, 32, 0], 15)
                self.assertLess(pixels[32, 64, 2] - pixels[32, 64, 0], 10)
                self.assertGreater(pixels[95:98, 64, 0].max(), pixels[85, 64, 0] + 5)
