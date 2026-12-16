"""Compare the downtown game network to a supplied UTA GTFS ZIP.

Run from the checkout with python3 scripts/check_rail.py path/to/GTFS.zip
Only checks the most common full service pattern per direction and line.
The rail geometry in the game comes from OSM. No GTFS data is exported.
"""
from collections import Counter, defaultdict
import csv
from io import TextIOWrapper
import json
import math
from pathlib import Path
import sys
from zipfile import ZipFile

network = json.loads((Path(__file__).parent.parent / 'src/city/network.json').read_text())
feed = ZipFile(sys.argv[1])


def rows(table):
    with feed.open(table + '.txt') as file:
        yield from csv.DictReader(TextIOWrapper(file, encoding='utf-8-sig'))


def xy(record, key):
    x = (float(record[key+'_lon'])+111.88821725)*84417.566
    z = (40.77743235-float(record[key+'_lat']))*111049.61
    return x, z


def gap(p, path):
    best = math.inf
    for (x,z), (u,v) in zip(path, path[1:]):
        dx,dz = u-x,v-z
        t = max(0, min(1, ((p[0]-x)*dx+(p[1]-z)*dz)/(dx*dx+dz*dz or 1)))
        best = min(best, math.hypot(x+t*dx-p[0], z+t*dz-p[1]))
    return best


print('Feed', next(rows('feed_info'))['feed_version'])
lines = {r['route_id']:int(r['route_short_name']) for r in rows('routes')
         if r['route_short_name'] in ('701','703','704')}
patterns = defaultdict(Counter)
for trip in rows('trips'):
    if trip['route_id'] in lines:
        key = lines[trip['route_id']], trip['direction_id']
        patterns[key][trip['shape_id'],trip['trip_headsign']] += 1
chosen = {counter.most_common(1)[0][0][0]: (line,counter.most_common(1)[0][0][1])
          for (line, direction), counter in patterns.items()}
shapes = defaultdict(list)
for p in rows('shapes'):
    if p['shape_id'] in chosen:
        shapes[p['shape_id']].append((int(p['shape_pt_sequence']),xy(p,'shape_pt')))
examples = {}
for t in rows('trips'):
    if t['shape_id'] in chosen:
        examples.setdefault(t['shape_id'],t['trip_id'])
trips = {v:k for k,v in examples.items()}
stops = {s['stop_id']:(s['stop_name'].removesuffix(' Station'),xy(s,'stop')) for s in rows('stops')}
sequences = defaultdict(list)
for t in rows('stop_times'):
    if t['trip_id'] not in trips:
        continue
    name, (x,z) = stops[t['stop_id']]
    if -2120<x<5200 and -1620<z<4200:
        sequences[trips[t['trip_id']]].append((int(t['stop_sequence']),name))
assert len(chosen)==len(network['services'])==6
for sid,(line,headsign) in chosen.items():
    service = next(r for r in network['services'] if r['line']==line and r['headsign']==headsign.removeprefix('To '))
    order = [name for n,name in sorted(sequences[sid])]
    assert service['stops']==order, (line,headsign,order)
    game = [p for w in service['ways'] for p in network['ways'][w]]
    shape = [p for n,p in sorted(shapes[sid])]
    samples = [p for p in shape if -2120<p[0]<5200 and -1620<p[1]<4200]
    offsets = sorted(gap(p,game) for p in samples)
    print(line, headsign, len(order), 'stops in order,',len(samples),
          'route samples, median / max distance in m:',
          round(offsets[len(offsets)//2],1), round(max(offsets),1))
    assert max(offsets)<35, (line,headsign,max(offsets))
