#!/usr/bin/env python3
"""One database file with everything the app knows: battles.db (SQLite).

It is made from data/*.json and the replay files in replay/battles, so never edit it by hand. Run this again after a change.
"""
import json
import math
import pathlib
import re
import sqlite3
import unicodedata
from urllib.parse import unquote

here = pathlib.Path(__file__).parent
data = here.parent / 'data'
replays = here.parent / 'replay' / 'battles'
out = here.parent / 'battles.db'

TABLES = """
CREATE TABLE about (item TEXT PRIMARY KEY, text TEXT);
CREATE TABLE wars (id TEXT PRIMARY KEY, name TEXT NOT NULL, start_year INTEGER, end_year INTEGER, part_of TEXT, about TEXT);
CREATE TABLE battles (id TEXT PRIMARY KEY, name TEXT NOT NULL, year INTEGER NOT NULL, century INTEGER, date TEXT, country TEXT, lat REAL, lon REAL, place_note TEXT,
  war_id TEXT REFERENCES wars(id), result TEXT, what_happened TEXT, why_it_matters TEXT, wikipedia TEXT, entry_checked INTEGER, losses_checked INTEGER,
  replay INTEGER, replay_level TEXT, narrated INTEGER);
CREATE TABLE sides (battle_id TEXT REFERENCES battles(id), side TEXT, name TEXT, leaders TEXT, forces TEXT, losses TEXT, color TEXT, replay_men INTEGER, replay_lost INTEGER, PRIMARY KEY (battle_id, side));
CREATE TABLE leaders (battle_id TEXT REFERENCES battles(id), side TEXT, name TEXT, role TEXT, what_they_did TEXT);
CREATE TABLE units (battle_id TEXT REFERENCES battles(id), id TEXT, side TEXT, kind TEXT, name TEXT, men INTEGER, led_by TEXT, about TEXT, certainty TEXT, source TEXT, PRIMARY KEY (battle_id, id));
CREATE TABLE phases (battle_id TEXT REFERENCES battles(id), number INTEGER, start_clock TEXT, end_clock TEXT, title TEXT, text TEXT, narration TEXT, PRIMARY KEY (battle_id, number));
CREATE TABLE claims (battle_id TEXT REFERENCES battles(id), phase INTEGER, certainty TEXT, claim TEXT);
CREATE TABLE doubts (battle_id TEXT REFERENCES battles(id), certainty TEXT, title TEXT, text TEXT);
CREATE TABLE positions (battle_id TEXT, unit_id TEXT, clock TEXT, lat REAL, lon REAL, facing REAL, width_m REAL, depth_m REAL, share_left REAL, FOREIGN KEY (battle_id, unit_id) REFERENCES units(battle_id, id));
CREATE TABLE sources (battle_id TEXT REFERENCES battles(id), title TEXT, used_for TEXT, url TEXT);
CREATE TABLE other_battles (id INTEGER PRIMARY KEY, war_id TEXT REFERENCES wars(id), name TEXT, year INTEGER, month INTEGER, date TEXT, lat REAL, lon REAL, kind TEXT, note TEXT);
CREATE TABLE campaigns (id TEXT PRIMARY KEY, name TEXT, leader TEXT, start_year INTEGER, end_year INTEGER, war_ids TEXT, about TEXT, note TEXT);
CREATE TABLE campaign_stops (campaign_id TEXT REFERENCES campaigns(id), number INTEGER, name TEXT, date TEXT, lat REAL, lon REAL, kind TEXT, battle_id TEXT, army TEXT, what_happened TEXT, PRIMARY KEY (campaign_id, number));
CREATE TABLE events (id TEXT PRIMARY KEY, layer TEXT, name TEXT, year INTEGER, date TEXT, place TEXT, lat REAL, lon REAL, who TEXT, what_happened TEXT, why_it_matters TEXT, source TEXT, checked INTEGER);
CREATE TABLE reading (battle_id TEXT REFERENCES battles(id), war_id TEXT REFERENCES wars(id), event_id TEXT REFERENCES events(id), campaign_id TEXT, stop INTEGER, kind TEXT, title TEXT, author TEXT, url TEXT, start_at TEXT);
CREATE INDEX battles_year ON battles(year);
CREATE INDEX positions_unit ON positions(battle_id, unit_id);
CREATE INDEX other_war ON other_battles(war_id);
CREATE VIEW battle_overview AS SELECT b.year, b.name AS battle, b.date, b.country, w.name AS war, a.name AS side_a, a.leaders AS leaders_a, a.forces AS forces_a, a.losses AS losses_a,
  z.name AS side_b, z.leaders AS leaders_b, z.forces AS forces_b, z.losses AS losses_b, b.result, b.replay FROM battles b JOIN wars w ON w.id = b.war_id
  JOIN sides a ON a.battle_id = b.id AND a.side = 'a' JOIN sides z ON z.battle_id = b.id AND z.side = 'b' ORDER BY b.year;
CREATE VIEW all_fights AS SELECT year, name, date, lat, lon, war_id, 1 AS main FROM battles UNION ALL SELECT year, name, date, lat, lon, war_id, 0 FROM other_battles ORDER BY year;
"""


def load(name):
    return json.loads((data / f'{name}.json').read_text())


def words(text):
    plain = unicodedata.normalize('NFD', text).encode('ascii', 'ignore').decode().lower()
    return {w for w in re.findall('[a-z]{3,}', plain) if w not in {'the', 'and', 'von', 'van', 'allies', 'other'}}


def same_sides(battle, game):
    """Which side of the directory entry each side of the replay is, by the names and leaders they share."""
    keys = list(game['sides'])
    about = {k: words(' '.join([s['name'], *(l[0] for l in s['leaders'])])) for k, s in game['sides'].items()}
    mine = {k: words(battle[k]['name'] + ' ' + battle[k]['led']) for k in 'ab'}
    straight = len(about[keys[0]] & mine['a']) + len(about[keys[1]] & mine['b'])
    crossed = len(about[keys[0]] & mine['b']) + len(about[keys[1]] & mine['a'])
    if straight == crossed:
        raise SystemExit(f"{battle['id']}: cannot tell which side is which")
    return dict(zip(keys, 'ab' if straight > crossed else 'ba'))


def add(db, table, *row):
    db.execute(f"INSERT INTO {table} VALUES ({','.join('?' * len(row))})", row)


def add_replay(db, battle, game):
    ident, side = battle['id'], same_sides(battle, game)
    ground = json.loads((replays / pathlib.Path(game['terrain']).name).read_text())
    lat0, lon0 = ground['origin']
    scale, turn = game.get('scale', 1), math.radians(game['frame']['bearing'])
    assert game['trackColumns'][:6] == ['time', 'r', 'f', 'h', 'width', 'depth'] and game['trackColumns'][8] == 'alive', ident
    for key, s in game['sides'].items():
        men = [(u['men'], u['track'][-1][8]) for u in game['units'] if u['side'] == key]
        db.execute('UPDATE sides SET color=?, replay_men=?, replay_lost=? WHERE battle_id=? AND side=?',
                   (s['color'], sum(m for m, _ in men), round(sum(m * (1 - alive) for m, alive in men)), ident, side[key]))
        for name, role, did in s['leaders']:
            add(db, 'leaders', ident, side[key], name, role or None, did or None)
    script = replays / f'{ident}-voice.json'
    lines = json.loads(script.read_text())['lines'] if script.exists() else []
    for n, p in enumerate(game['phases'], 1):
        add(db, 'phases', ident, n, p['start'], p['end'], p['title'], p['text'], lines[n - 1] if len(lines) == len(game['phases']) else None)
        for level, claim in p.get('sure', []):
            add(db, 'claims', ident, n, level, claim)
    for level, title, text in game.get('doubts', []):
        add(db, 'doubts', ident, level, title, text)
    for source in game['sources']:
        add(db, 'sources', ident, *(source + [None, None])[:3])
    for u in game['units']:
        add(db, 'units', ident, u['id'], side[u['side']], u['kind'], u['label'], u['men'], u.get('led'), u.get('about'), u.get('sure'), u.get('source'))
        for clock, r, f, h, width, depth, _, _, alive, *_ in u['track']:
            east = (r * math.cos(turn) + f * math.sin(turn)) * scale
            north = (f * math.cos(turn) - r * math.sin(turn)) * scale
            add(db, 'positions', ident, u['id'], clock, round(lat0 + north / 111320, 5), round(lon0 + east / 111320 / math.cos(math.radians(lat0)), 5),
                round((h + game['frame']['bearing']) % 360, 1), round(width * scale), round(depth * scale), alive)
    return bool(lines)


out.unlink(missing_ok=True)
db = sqlite3.connect(':memory:')
db.executescript(TABLES)
for item, text in {
    'what this is': 'The database behind the History explorer: wars, battles, units, movements, campaigns, events and reading lists.',
    'years': 'Years before Christ are negative: -216 is 216 BC. Centuries too.',
    'sides': 'Side a and side b are the same in every table.',
    'certainty': 'attested, approximate, disputed or guess. Positions and clock times in the replays are reconstructions, not measurements.',
    'checked': 'entry_checked and losses_checked are 1 when the entry or its losses were compared with a source.',
    'other_battles': 'Smaller battles and sieges of each war. Nearly all dates and places were compared with Wikipedia (edition of October 2025); note says where sources disagree.',
    'men': 'For ships, tanks, guns and planes, men in the units table counts the machines, not their crews.',
    'facing': 'Degrees clockwise from north.',
}.items():
    add(db, 'about', item, text)
for w in load('wars'):
    add(db, 'wars', w['id'], w['name'], w['start'], w['end'], w['group'], w['about'])
ready = {b['id'] for b in json.loads((replays / 'index.json').read_text())}
entry = {b['id']: b for b in load('battles')}
for b in entry.values():
    game = json.loads((replays / f"{b['id']}.json").read_text()) if b['id'] in ready else None
    add(db, 'battles', b['id'], b['name'], b['year'], b['century'], b['date'], b['country'], b['lat'], b['lon'], b['placeNote'], b['war'], b['result'], b['what'], b['why'], b['source'],
        b['checked'], b['numbersChecked'], bool(game), game and game.get('level', 'detailed'), False)
    for k in 'ab':
        add(db, 'sides', b['id'], k, b[k]['name'], b[k]['led'], b[k]['force'], b[k]['losses'], None, None, None)
    if game and add_replay(db, b, game):
        db.execute('UPDATE battles SET narrated=1 WHERE id=?', (b['id'],))
for n, e in enumerate(load('engagements'), 1):
    add(db, 'other_battles', n, e['war'], e['name'], e['year'], e['month'], e['date'], e['lat'], e['lon'], e['kind'], e.get('note'))


def add_reading(refs, wiki=None, battle=None, war=None, event=None, campaign=None, stop=None):
    pages = [{'kind': 'wiki', 'title': unquote(url.split('/wiki/')[1]).replace('_', ' '), 'by': f'Wikipedia ({tongue})', 'url': url} for tongue, url in (wiki or {}).items()]
    for r in refs + pages:
        add(db, 'reading', battle, war, event, campaign, stop, r['kind'], r['title'], r.get('by'), r['url'], r.get('from'))


for battle, refs in load('reading').items():
    add_reading(refs, entry[battle].get('wiki'), battle=battle)
for w in load('wars'):
    add_reading([], w.get('wiki'), war=w['id'])
for c in load('campaigns'):
    add(db, 'campaigns', c['id'], c['name'], c['leader'], c['start'], c['end'], ', '.join([c['war']] if isinstance(c.get('war'), str) else c.get('war', [])), c['about'], c.get('note'))
    for n, s in enumerate(c['stops'], 1):
        s = {**{k: entry[s['battle']][k] for k in ('name', 'date', 'lat', 'lon', 'what')}, **s} if s.get('battle') else s
        add(db, 'campaign_stops', c['id'], n, s['name'], s['date'], s['lat'], s['lon'], s.get('kind'), s.get('battle'), s.get('army'), s['what'])
        add_reading(s.get('refs', []), s.get('wiki'), campaign=c['id'], stop=n)
for e in load('events'):
    add(db, 'events', e['id'], e['layer'], e['name'], e['year'], e['date'], e['place'], e['lat'], e['lon'], e['who'], e['what'], e['why'], e['source'], e['checked'])
    add_reading(e.get('refs') or [], e.get('wiki'), event=e['id'])
db.commit()
assert not db.execute('PRAGMA foreign_key_check').fetchall()
db.execute('VACUUM')
out.write_bytes(db.serialize())  # written in one go: the shared folder does not like SQLite's locks
for (table,) in db.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid").fetchall():
    print(table, db.execute(f'SELECT count(*) FROM {table}').fetchone()[0])
print(out, out.stat().st_size, 'bytes')
