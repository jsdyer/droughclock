import unittest,json,sys,hashlib,re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'scripts'))
from refresh import directory, digest, pack
class Data(unittest.TestCase):
    def test_samples(self):
        b=(root/'web/data/samples.json').read_bytes()
        s=json.loads(b)
        status=json.loads((root/'web/data/status.json').read_bytes())
        self.assertEqual(digest(b),status['sha256'])
        self.assertEqual(digest(pack(s['places'])),s['points_sha256'])
        self.assertEqual(status['months'],len(s['series']))
        self.assertEqual(status['latest'],max(s['series']))
        self.assertEqual(status['places'],len(s['places']))
        ids=set(p[0] for p in s['places'])
        self.assertEqual(len(ids),len(s['places']))
        for name,a,c in json.loads((root/'web/config.json').read_bytes())['examples']:
            self.assertIn(a,ids);self.assertIn(c,ids)
        for m,entry in s['series'].items():
            self.assertEqual(len(entry['values']),len(s['places']))
            self.assertRegex(entry['values'],r'^[.0-4?]+$')
            self.assertRegex(entry['file'],rf'^(?:cdm|CDM)_{m.replace("-","_")}_\d\d\.tif$')
            self.assertRegex(entry['sha256'],r'^[a-f0-9]{64}$')
    def test_reordered_and_incomplete_months(self):
        records=[f'href="CDM_{m.replace("-","_")}_28.tif" 2026-02-11 12:55' for m in json.loads((root/'web/data/samples.json').read_bytes())['series']]
        def parse(lines):return directory(('\n'.join(lines)).encode())
        self.assertEqual(list(parse(records)),list(parse(reversed(records))))
        with self.assertRaises(ValueError):parse(records[2:10])
        with self.assertRaises(ValueError):parse(records+[records[0]])
