import json
from pathlib import Path
import sys
import unittest

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'scripts'))
from pin_duel import extract

class PinnedMaps(unittest.TestCase):
    def test_extra_pair_and_different_point_order(self):
        source = {'places': [[3], [1], [8]], 'base': 'https://example.org/',
                  'series': {'2026-01': {'values': '1?2'}, '2026-02': {'values': '203'}}}
        pinned = extract(source, b'example', '2026-01', '2026-01', [[8,3],[1,8]])
        self.assertEqual(pinned['places'], [[8],[3],[1]])
        self.assertEqual(pinned['series'], {'2026-01': {'values': '21?'}})
        self.assertEqual(source['series']['2026-01']['values'], '1?2')
        with self.assertRaises(ValueError):
            extract(source, b'', '2025-01', '2026-01', [[1,3]])
        with self.assertRaises(ValueError):
            extract(source, b'', '2026-01', '2026-02', [[3,3]])

    def test_edition_against_saved_map_versions(self):
        data = root/'web/data'
        current = json.loads((data/'samples.json').read_text())
        old = json.loads((data/'duel-2026-11.json').read_text())
        first = min(old['series'])
        last = max(old['series'])
        for key, row in old['series'].items():
            if current['series'][key]['sha256'] != row['sha256']:
                saved = data/'revisions'/(key+'-'+row['sha256']+'.json')
                current['series'][key] = json.loads(saved.read_text())
        rebuilt = extract(current, b'', first, last, old['rounds'])
        self.assertEqual(old['places'], rebuilt['places'])
        for key, row in old['series'].items():
            self.assertEqual(row['values'], rebuilt['series'][key]['values'])
            self.assertNotIn('?', row['values'])
