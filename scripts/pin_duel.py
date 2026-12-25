"""Extract a named, immutable set of monthly point samples for a replay challenge."""
import argparse
from pathlib import Path
import json
from refresh import ROOT, digest, pack

def extract(source, raw, first, end, rounds):
    keys = sorted(k for k in source['series'] if first <= k <= end)
    if not keys or keys[0] != first or keys[-1] != end:
        raise ValueError('The requested start and end maps are required')
    if not rounds or any(len(pair) != 2 or pair[0] == pair[1] for pair in rounds):
        raise ValueError('Use pairs of distinct place IDs')
    ids = list(dict.fromkeys(p for pair in rounds for p in pair))
    positions = {p[0]: i for i, p in enumerate(source['places'])}
    indices = [positions[p] for p in ids]
    series = {}
    for key in keys:
        row = source['series'][key]
        series[key] = {**row, 'values': ''.join(row['values'][i] for i in indices)}
    return {'title': 'Canadian Drought Monitor · points in replay order',
            'legend': 'Each character matches one place. 0 means D0, 1–4 mean drought classes D1–D4, . means no class, ? means unavailable.',
            'source_sha256': digest(raw), 'rounds': rounds,
            'places': [source['places'][i] for i in indices], 'base': source['base'], 'series': series}

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('first')
    parser.add_argument('end')
    args = parser.parse_args()
    config = json.loads((ROOT/'web/config.json').read_text())
    file = ROOT/'web/data/samples.json'
    raw = file.read_bytes()
    output = extract(json.loads(raw), raw, args.first, args.end, config['rounds'])
    path = file.with_name('duel-'+args.end+'.json')
    with path.open('xb') as target:
        target.write(pack(output))
