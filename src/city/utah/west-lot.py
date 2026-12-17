"""Extract the OSM boundary, access roads, walks and Stadium TRAX platforms."""
import json
from pathlib import Path
import sys
import urllib.request
import xml.etree.ElementTree as ET

url = 'https://api.openstreetmap.org/api/0.6/map?bbox=-111.8535,40.7582,-111.8496,40.7615'
if len(sys.argv) > 1:
    root = ET.parse(sys.argv[1]).getroot()
else:
    request = urllib.request.Request(url, headers={'User-Agent': 'slcgta.dev/1.0'})
    with urllib.request.urlopen(request, timeout=60) as f:
        root = ET.parse(f).getroot()

nodes = {p.get('id'): [round((float(p.get('lon')) + 111.88821725) * 84417.566, 2),
                        round((40.77743235 - float(p.get('lat'))) * 111049.61, 2)]
         for p in root.findall('node')}
ways = {int(w.get('id')): [nodes[n.get('ref')] for n in w.findall('nd')] for w in root.findall('way')}

def lines(*ids):
    return [ways[i][:-1] if ways[i][0] == ways[i][-1] else ways[i] for i in ids]

lot = {
    'edge': lines(33637579)[0],
    'entrance': ways[33793831],
    'westGate': ways[172298535],
    'service': ways[1324934533],
    'circulation': ways[356660834],
    'aisles': lines(356660837, 356660841, 356660839, 356660843, 356660835,
                    356660838, 356660836, 356660840, 356660845),
    'walks': lines(257447113, 705009100, 705009101, 708957108, 1177952744, 1177953333,
                   1251328925, 1340670957, 1351858693, 1351858694, 1351858695, 316472314,
                   504916328, 912161806, 912161807, 1390211912, 1417055133, 1551835207),
    'crossings': lines(705009099, 1417055134, 172298536, 172298542),
    'platforms': lines(172298552, 172298553),
    'shelters': lines(506131234, 506131247, 506131267, 506131284, 1230180181, 1230180182),
}
Path(__file__).with_name('west-lot.json').write_text(json.dumps(lot, separators=(',', ':'))+'\n')
