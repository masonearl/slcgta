"""Extract only public-facing Social Hall fixtures from the central OSM snapshot."""
from pathlib import Path
import json
import os
import xml.etree.ElementTree as ET

root=Path(__file__).resolve().parents[1]
source=ET.parse(Path(os.environ.get('SLC_CACHE','.local/geo'))/'center2.osm')
points={}
fixtures=[]
entries={}
types={'bench':'bench','bicycle_parking':'rack','waste_basket':'bin','recycling':'recycle'}
for node in source.findall('node'):
    x=round((float(node.get('lon'))+111.88821725)*84417.566,2)
    z=round((40.77743235-float(node.get('lat')))*111049.61,2)
    key=node.get('id')
    points[key]=(x,z)
    if not 7<x<236 or not 901<z<1129:continue
    tags={t.get('k'):t.get('v') for t in node.findall('tag')}
    if tags.get('access')=='private':continue
    if tags.get('entrance')=='yes' or tags.get('amenity') in ['parking_entrance','loading_dock']:
        entries[key]=[x,z]
    kind=types.get(tags.get('amenity'))
    if tags.get('barrier')=='bollard':kind='bollard'
    if tags.get('vending')=='parking_tickets':kind='meter'
    if tags.get('emergency')=='fire_hydrant':kind='hydrant'
    if tags.get('highway')=='bus_stop':kind='bus'
    if key=='1834370559':kind='marker'
    if not kind:continue
    # Inside the store and behind its facade.
    if key=='11198522741':continue
    item=dict(id=int(key),type=kind,x=x,z=z)
    if kind=='rack':item['capacity']=int(tags.get('capacity',2))
    if kind=='bus':
        item.update(shelter=tags.get('shelter')=='yes',seat=tags.get('bench')=='yes',code=tags['ref'])
    fixtures.append(item)
ways={}
for way in source.findall('way'):
    key=way.get('id')
    # The State Street shelter, Harmons parking apron and public-facing
    # service lanes. Exclude private access ways.
    if key in ['1525349227','1182077550','1182077552','749752295','749752296',
               '749752297','749752298','749752300','749752301','1528454089',
               '1213281759','1213281760','1213281761','1213281762']:
        ways[key]=[points[n.get('ref')] for n in way.findall('nd')]
assert len(fixtures)>30 and len(ways)==14 and len(entries)==7,(len(fixtures),len(ways),len(entries))
out=root/'src/city/blocks/social-street.json'
out.write_text(json.dumps(dict(fixtures=fixtures,entries=entries,ways=ways),separators=(',',':')).replace('},{"id":','},\n{"id":')+'\n')
