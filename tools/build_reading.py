#!/usr/bin/env python3
"""Books, sources, articles and videos for each battle: tools/reading.txt and the campaign stops become data/reading.json."""
import json
import pathlib

here = pathlib.Path(__file__).parent
data = here.parent / 'data'
battles = [b['id'] for b in json.loads((data / 'battles.json').read_text())]
reading = {i: [] for i in battles}


def add(battle, ref):
    if all(r['url'] != ref['url'] for r in reading[battle]):
        reading[battle].append(ref)


for line in (here / 'reading.txt').read_text().splitlines():
    if not line.strip() or line.startswith('#'):
        continue
    battle, kind, title, by, at = line.split('|')
    if kind == 'b':
        assert at.isdigit(), line
        add(battle, {'kind': 'book', 'title': title, 'by': by, 'url': f'https://www.goodreads.com/book/show/{at}'})
    elif kind == 'v':
        assert len(at) == 11, line
        add(battle, {'kind': 'video', 'title': title, 'by': 'YouTube', 'url': f'https://www.youtube.com/watch?v={at}'})
    else:
        assert at.startswith('https://'), line
        add(battle, {'kind': 'article', 'title': title, 'by': by, 'url': at})

campaigns = json.loads((data / 'campaigns.json').read_text())
for campaign in campaigns if isinstance(campaigns, list) else campaigns['campaigns']:
    for stop in campaign['stops']:
        for ref in stop.get('refs', []) if stop.get('battle') else []:
            add(stop['battle'], ref)

empty = [i for i in battles if not reading[i]]
(data / 'reading.json').write_text(json.dumps(reading, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(battles) - len(empty), 'battles with a reading list; without:', empty or 'none')
for kind in ('book', 'text', 'article', 'video'):
    print(kind, sum(r['kind'] == kind for refs in reading.values() for r in refs), 'missing:', sum(all(r['kind'] != kind for r in refs) for refs in reading.values()))
