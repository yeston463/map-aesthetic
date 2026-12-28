"""Unit checks for the skill-shipped regional relief data preparer."""
import importlib.util
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest import mock

SCRIPT = Path(__file__).resolve().parents[1] / 'skills/map-aesthetic/scripts/prepare_relief.py'
spec = importlib.util.spec_from_file_location('prepare_relief', SCRIPT)
prep = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prep)


class PrepareReliefTests(unittest.TestCase):
    def test_tile_range_matches_known_z12_sheets(self):
        interlaken_bounds = (*prep.lnglat(2136, 1449, 12), *prep.lnglat(2141, 1443, 12))
        self.assertEqual(prep.tile_range(interlaken_bounds, 12), (2136, 1443, 5, 6))
        fuji_bounds = (*prep.lnglat(3624, 1621, 12), *prep.lnglat(3629, 1612, 12))
        self.assertEqual(prep.tile_range(fuji_bounds, 12), (3624, 1612, 5, 9))

    def test_bounds_and_pixel_cap_guards(self):
        with self.assertRaisesRegex(ValueError, 'antimeridian'):
            prep.validate_bounds([170, 35, -170, 36])
        with self.assertRaisesRegex(ValueError, '5 degrees'):
            prep.validate_bounds([7, 40, 8, 46])
        with self.assertRaisesRegex(ValueError, 'cap'):
            prep.tile_range([138.0, 35.0, 140.0, 37.0], 12)
        self.assertLessEqual(prep.choose_zoom([138.0, 35.0, 140.0, 37.0]), 11)

    def test_kind_mapping_excludes_pools_and_tunnels(self):
        self.assertEqual(prep.kind_for('water', {'class': 'lake'}), 'water')
        self.assertIsNone(prep.kind_for('water', {'class': 'swimming_pool'}))
        self.assertEqual(prep.kind_for('waterway', {'class': 'river'}), 'river')
        self.assertEqual(prep.kind_for('landcover', {'class': 'wood'}), 'forest')
        self.assertEqual(prep.kind_for('landcover', {'class': 'rock'}), 'rock')
        self.assertEqual(prep.kind_for('landuse', {'class': 'residential'}), 'urban')
        self.assertEqual(prep.kind_for('transportation', {'class': 'primary'}), 'road')
        self.assertEqual(prep.kind_for('transportation', {'class': 'tertiary'}), 'minor')
        self.assertIsNone(prep.kind_for('transportation', {'class': 'primary', 'brunnel': 'tunnel'}))

    def test_extract_name_skips_buffer_and_keeps_water_names(self):
        name, entry, score = prep.extract_name(
            'water_name', {'name': '河口湖', 'class': 'lake'},
            {'type': 'LineString', 'coordinates': [[100, 200], [500, 200]]},
            3626, 1615, 4096, 12,
        )
        self.assertEqual(name, '河口湖')
        self.assertEqual(entry[2], 'lake')
        self.assertEqual(score, 400.0)
        self.assertAlmostEqual(entry[0], prep.lnglat(3626 + 300 / 4096, 1615 + 200 / 4096, 12)[0], places=7)
        self.assertIsNone(
            prep.extract_name(
                'mountain_peak', {'name': 'Outside'},
                {'type': 'Point', 'coordinates': [4096, 100]},
                3626, 1615, 4096, 12,
            )
        )

    def test_cached_tile_legacy_fallback_and_offline_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            cache = Path(tmp) / 'cache'
            out = Path(tmp) / 'out'
            cache.mkdir()
            legacy = cache / '2136-1443.webp'
            legacy.write_bytes(b'old')
            self.assertEqual(prep.cached_tile_path(cache, 12, 2136, 1443, 'webp'), legacy)
            preferred = cache / '12-2136-1443.webp'
            preferred.write_bytes(b'new')
            self.assertEqual(prep.cached_tile_path(cache, 12, 2136, 1443, 'webp'), preferred)
            fake_mvt = types.ModuleType('mapbox_vector_tile')
            with mock.patch.dict(sys.modules, {'mapbox_vector_tile': fake_mvt}):
                with self.assertRaisesRegex(FileNotFoundError, '--fetch'):
                    prep.prepare((7.74, 46.60, 7.80, 46.65), 12, Path(tmp) / 'empty', out, fetch=False)


if __name__ == '__main__':
    unittest.main()
