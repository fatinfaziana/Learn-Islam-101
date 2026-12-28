"""Rebuild public/quran/*.json and src/data/quran-index.json.

Usage: python3 scripts/build-quran.py <folder>
The folder needs four files saved from https://api.alquran.cloud/v1/quran/<edition>
(quran-uthmani.json, en.sahih.json, ms.basmeih.json) and quran_transliteration.json from the
npm package quran-json. The text is never edited, apart from:
- the Bismillah joined to verse 1 of 112 surahs is shown on its own line by the app instead;
- a stray ". " at the start of two Basmeih verses is dropped, and ` is written as '.
"""
import json, os, sys

src = sys.argv[1]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
load = lambda n: json.load(open(os.path.join(src, n + '.json'), encoding='utf8'))
ar, en, ms = (load(n)['data']['surahs'] for n in ('quran-uthmani', 'en.sahih', 'ms.basmeih'))
tr = load('quran_transliteration')
index, juz_seen = [], set()
for s in range(114):
    a = [v['text'].replace('\ufeff', '').strip() for v in ar[s]['ayahs']]
    if s + 1 not in (1, 9):
        words = a[0].split(' ')
        assert len(words) > 4 or s, s
        a[0] = ' '.join(words[4:])
    e = [v['text'].strip() for v in en[s]['ayahs']]
    m = [v['text'].strip().removeprefix('. ').replace('`', "'") for v in ms[s]['ayahs']]
    t = [v['transliteration'].strip() for v in tr[s]['verses']]
    assert len(a) == len(e) == len(m) == len(t) and all(a + e + m + t), s + 1
    juz = []
    for i, v in enumerate(ar[s]['ayahs']):
        if v['juz'] not in juz_seen:
            juz_seen.add(v['juz'])
            juz.append([i + 1, v['juz']])
    sajda = [i + 1 for i, v in enumerate(ar[s]['ayahs']) if v['sajda']]
    with open(os.path.join(root, 'public/quran', f'{s + 1}.json'), 'w', encoding='utf8') as f:
        json.dump({'ar': a, 'tr': t, 'en': e, 'ms': m}, f, ensure_ascii=False, separators=(',', ':'))
    index.append({'n': s + 1, 'ar': tr[s]['name'], 'name': tr[s]['transliteration'], 'en': ar[s]['englishNameTranslation'],
                  'makkah': tr[s]['type'] == 'meccan', 'count': len(a), 'juz': juz, 'sajda': sajda})
assert sum(i['count'] for i in index) == 6236 and len(juz_seen) == 30
with open(os.path.join(root, 'src/data/quran-index.json'), 'w', encoding='utf8') as f:
    f.write('[\n' + ',\n'.join(json.dumps(i, ensure_ascii=False) for i in index) + '\n]\n')
