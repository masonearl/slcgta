"""Build controls.json from OSM. Run with SLC_CACHE pointing to existing extracts.

Database © OpenStreetMap contributors, ODbL 1.0
https://www.openstreetmap.org/copyright
"""
import collections
import json
import math
import os
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET

cache = Path(os.environ.get('SLC_CACHE', '.local/geo'))
cache.mkdir(parents=True, exist_ok=True)
points, controls, ways = {}, {}, {}
bounds = [(-111.900, 40.748 + i * .008, -111.877) for i in range(4)]
bounds += [(-111.900, 40.740, -111.877), (-111.877, 40.740, -111.863), (-111.877, 40.748, -111.863)]
for i, (west, south, east) in enumerate(bounds):
    path = cache / f'center{i}.osm'
    if not path.exists():
        url = f'https://api.openstreetmap.org/api/0.6/map?bbox={west:.3f},{south:.3f},{east:.3f},{south+.008:.3f}'
        subprocess.run(['curl', '--fail', '--location', '--compressed', '-A',
                        'slcgta.dev 1.0 (github.com/masonearl/slcgta)', url, '-o', path], check=True)
    root = ET.parse(path)
    for node in root.iter('node'):
        ident = node.get('id')
        x = (float(node.get('lon')) + 111.88821725) * 84417.566
        z = (40.77743235 - float(node.get('lat'))) * 111049.61
        points[ident] = x, z
        if -990 < x < (2090 if z > 2400 else 935) and 205 < z < 4150 and len(node):
            controls[ident] = {t.get('k'): t.get('v') for t in node.findall('tag')}
    for way in root.iter('way'):
        tags = {t.get('k'): t.get('v') for t in way.findall('tag')}
        if tags.get('highway') in ('primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'trunk', 'living_street'):
            ways[way.get('id')] = ([n.get('ref') for n in way.findall('nd')], tags)

# Preserve OSM way direction for forward/backward stop-line nodes. The game
# snaps each approach to its own simplified road geometry at runtime.
directions = collections.defaultdict(set)
for refs, tags in ways.values():
    for a, b in zip(refs, refs[1:]):
        dx, dz = (val - base for val, base in zip(points[b], points[a]))
        bearing = round(math.degrees(math.atan2(dx, -dz))) % 360
        for key, forward in [(a, False), (b, True)]:
            item = controls.get(key, {})
            direction = item.get('traffic_signals:direction', item.get('direction', 'both'))
            if direction in ('forward', 'backward') and forward != (direction == 'forward'):
                continue
            if tags.get('oneway') in ('yes', '-1') and forward != (tags['oneway'] == 'yes'):
                continue
            directions[key].add(bearing if forward else (bearing + 180) % 360)

data = dict(signals=[], stops=[], bus=[], poles=[], hydrants=[])
for ident, tags in controls.items():
    coord = [round(v * 10) for v in points[ident]]
    kind = tags.get('highway')
    if kind in ('stop', 'traffic_signals'):
        for heading in sorted(directions[ident]):
            if kind == 'stop':
                data['stops'].append([*coord, heading])
            else:
                crossing = int(tags.get('traffic_signals') == 'pedestrian_crossing')
                data['signals'].append([*coord, heading, crossing])
    elif kind == 'bus_stop':
        data['bus'].append([*coord, int(tags.get('shelter') == 'yes'), int(tags.get('bench') == 'yes')])
    elif tags.get('power') == 'pole':
        data['poles'].append(coord)
    elif tags.get('emergency') == 'fire_hydrant':
        data['hydrants'].append(coord)
for key, rows in data.items():
    rows.sort()
    print(key, len(rows))
Path(__file__).with_name('controls.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
