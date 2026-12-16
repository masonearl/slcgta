"""Extract the exterior parts of Rice-Eccles Stadium from OpenStreetMap XML."""
import json
from pathlib import Path
import sys
import urllib.request
import xml.etree.ElementTree as ET

source = 'https://api.openstreetmap.org/api/0.6/map?bbox=-111.853,40.757,-111.847,40.761'
if len(sys.argv) > 1:
    root = ET.parse(sys.argv[1]).getroot()
else:
    request = urllib.request.Request(source, headers={'User-Agent': 'slcgta.dev/1.0'})
    with urllib.request.urlopen(request, timeout=60) as response:
        root = ET.parse(response).getroot()

def local(p):
    x = (float(p.get('lon')) + 111.88821725) * 84417.566
    z = (40.77743235 - float(p.get('lat'))) * 111049.61
    return round(x-3323.5, 2), round(z-1939, 2)

points = {p.get('id'): local(p) for p in root.findall('node')}
parts = []
for way in root.findall('way'):
    tags = {t.get('k'): t.get('v') for t in way.findall('tag')}
    loop = [points[node.get('ref')] for node in way.findall('nd')]
    if way.get('id') == '33632892':
        exterior = loop[:-1]
    if not tags.get('building:part') or not loop:
        continue
    # Omit decorative sign shapes. The game draws plain text on the boards.
    if tags.get('building:colour') == 'red':
        continue
    x, z = loop[0]
    if not (-111 < x < 105 and -102 < z < 135):
        continue
    if loop[-1] == loop[0]:
        loop.pop()
    def value(name):
        return float(tags.get(name, '0'))
    parts.append([value('building:min_level'), value('building:levels'), value('roof:levels'),
                  value('roof:direction'), tags.get('building:colour', ''),
                  tags.get('roof:colour', ''), tags.get('building:material', ''),
                  [c for p in loop for c in p]])

out = Path(__file__).with_name('stadium.json')
out.write_text(json.dumps({'exterior': exterior, 'parts': parts}, separators=(',', ':'))+'\n')
print(len(parts), 'parts')
