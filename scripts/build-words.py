"""Rebuild src/data/words.json from scripts/quran-words.txt.

Usage: python3 scripts/build-words.py <corpus.txt> <word-by-word data.json>
- corpus: quranic-corpus-morphology-0.4.txt, Quranic Arabic Corpus, http://corpus.quran.com
- word by word: data.json of the npm package @kmaslesa/holy-quran-word-by-word-full-data
The build stops if a word or its best verse is not in the corpus. Pass --check to print the
English word-by-word meaning beside ours.
"""
import collections, json, os, re, sys

here = os.path.dirname(os.path.abspath(__file__))
AR = dict(zip("'>&<}AbptvjHxd*rzs$SDTZEgfqklmnhwYyFNKaui~o`{^#_", 'ءأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيًٌٍَُِّْٰٱٓٔـ'))
arabic = lambda s: ''.join(AR[c] for c in s)
found = collections.defaultdict(lambda: {'roots': collections.Counter(), 'at': []})
for line in open(sys.argv[1], encoding='utf8'):
    if line.startswith('(') and 'STEM' in line:
        loc, _, tag, f = line.rstrip('\n').split('\t')
        lem = re.search(r'LEM:([^|]+)', f)
        if lem and tag in ('N', 'ADJ', 'PN'):
            s, a, p, _ = map(int, loc[1:-1].split(':'))
            root = re.search(r'ROOT:([^|]+)', f)
            e = found[lem[1]]
            e['at'].append((s, a, p))
            if root: e['roots'][root[1]] += 1
gloss = {}
for page in json.load(open(sys.argv[2], encoding='utf8')):
    for a in page['ayahs']:
        for w in a['words']:
            if w and w['char_type_name'] == 'word':
                gloss[w['parentAyahVerseKey'] + ':' + str(w['position'])] = (w['translation'] or {}).get('text')
out, bad = [], []
for line in open(os.path.join(here, 'quran-words.txt'), encoding='utf8'):
    if line.startswith('#') or not line.strip(): continue
    lem, name, en, ms, group, use, best = line.rstrip('\n').split('|')
    if lem not in found:
        bad.append(f'{lem} ({name}) is not in the corpus'); continue
    e = found[lem]
    b = tuple(map(int, best.split(':')))
    verses = list(dict.fromkeys(v[:2] for v in e['at']))
    if b not in verses:
        bad.append(f'{lem} ({name}) is not in {best}; first: {verses[:6]}'); continue
    if '--check' in sys.argv:
        print(name, '=', en, '|', ' / '.join(str(gloss.get(f'{s}:{a}:{p}')) for s, a, p in e['at'] if (s, a) == b))
    shown = re.sub(r'\d+$', '', lem)
    shown = shown[0] + shown[2:] if len(shown) > 1 and shown[1] == '~' else shown
    root = e['roots'].most_common(1)[0][0] if e['roots'] and group not in ('people',) else ''
    out.append({'id': re.sub(r'[^a-z]+', '-', name.lower()).strip('-'), 'ar': arabic(shown), 'name': name, 'def': {'en': en, 'ms': ms}, 'group': group, 'use': use.strip('+'), **({'also': True} if '+' in use else {}),
                'root': ' '.join(arabic(root.replace('A', '>'))), 'count': len(e['at']), 'at': [f'{s}:{a}' for s, a in [b] + [v for v in verses if v != b][:4]]})
ids = collections.Counter(x['id'] for x in out)
bad += [f'id {k} is used twice' for k, n in ids.items() if n > 1]
if bad: sys.exit('\n'.join(bad))
with open(os.path.join(here, '../src/data/words.json'), 'w', encoding='utf8') as f:
    f.write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in out) + '\n]\n')
print(len(out), 'words')
