"""Rebuild public/zones-map.json: simplified borders of the JAKIM zones.

Usage: python3 scripts/build-zone-map.py <malaysia.district-jakim.geojson>
Source: https://github.com/mptwaktusolat/jakim.geojson
Five districts are moved to the zone JAKIM itself lists them in (see src/data/zones.json). The
mountain zones have no border in the source, so people there choose them by hand.
"""
import json, os, sys

FIX = {'Kerian': 'PRK06', 'Kinta': 'PRK02', 'Hilir Perak': 'PRK05', 'Rompin': 'PHG07'}

def simplify(p, tol):
    keep, stack = {0, len(p) - 1}, [(0, len(p) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = p[a], p[b]
        dx, dy = x2 - x1, y2 - y1
        n = (dx * dx + dy * dy) ** .5
        far, at = 0, None
        for i in range(a + 1, b):
            x, y = p[i]
            d = abs(dy * (x - x1) - dx * (y - y1)) / n if n else ((x - x1) ** 2 + (y - y1) ** 2) ** .5
            if d > far: far, at = d, i
        if far > tol:
            keep.add(at); stack += [(a, at), (at, b)]
    return [p[i] for i in sorted(keep)]

out = {}
for f in json.load(open(sys.argv[1], encoding='utf8'))['features']:
    q, g = f['properties'], f['geometry']
    zone = FIX.get(q['name'], q['jakim_code'])
    for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
        pts = simplify([tuple(c[:2]) for c in poly[0]], .003)
        if len(pts) > 3: out.setdefault(zone, []).append([round(v, 3) for c in pts[:-1] for v in c])
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/zones-map.json')
json.dump(out, open(path, 'w'), separators=(',', ':'))
print(len(out), 'zones', os.path.getsize(path) // 1024, 'KB')
