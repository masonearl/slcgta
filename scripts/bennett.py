# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pyproj", "shapely>=2"]
# ///
"""Build the Bennett block inventory from geo.py and an OSM snapshot."""
import json, os
import xml.etree.ElementTree as ET
from urllib.request import Request, urlopen
import numpy as np
from pathlib import Path
from pyproj import Transformer
from shapely import Polygon, Point, contains_xy, union_all
base=Path(__file__).resolve().parents[1]
cache=Path(os.environ.get('SLC_CACHE','.local/geo'))
data=json.loads((base/'public/geo/slc.json').read_text())
block=json.loads((base/'public/blocks/data.json').read_text())['central']['blocks'][2]
project=Transformer.from_crs(4326,6341,always_xy=True)
def utm(x,z):
    return project.transform(-111.88821725+x/84417.566,40.77743235-z/111049.61)
E,N=utm(123,1262)
east,north=np.meshgrid(np.arange(int(E)-150,int(E)+150),np.arange(int(N)-150,int(N)+150))
lon,lat=Transformer.from_crs(6341,4326,always_xy=True).transform(east+.5,north+.5)
x=(lon+111.88821725)*84417.566
z=(40.77743235-lat)*111049.61
def surface(field):
    grid=np.hstack([np.load(cache/f'{i}13.npz')[field] for i in [24,25]])
    return grid[4513999-north,east-424000]
ground=surface('ground')
roof=surface('roof')
def poly(i):
    b=data['buildings'][i]
    return Polygon([(a/10,b/10) for a,b in zip(b[3::2],b[4::2])])

assert block['id']=='central-123-1262'
out=base/'src/city/blocks'
source=cache/'bennett.osm'
if not source.exists():
    url='https://api.openstreetmap.org/api/0.6/map?bbox=-111.88825,40.765,-111.88531,40.76722'
    with urlopen(Request(url, headers={'User-Agent':'slcgta.dev (github.com/masonearl/slcgta)'})) as response:
        source.write_bytes(response.read())
osm=ET.parse(source)
points={e.get('id'):(round((float(e.get('lon'))+111.88821725)*84417.566,2),
                     round((40.77743235-float(e.get('lat')))*111049.61,2)) for e in osm.findall('node')}
ways={int(w.get('id')):[points[n.get('ref')] for n in w.findall('nd')] for w in osm.findall('way')}

parts={i:poly(i) for i in block['buildings']}
models=[]
survey={}
def building(name,way,curb,*members):
    u,v=curb
    street=ground[((x-u)**2+(z-v)**2<=36)&(ground>0)]
    assert len(street)>20
    group=[]
    for role,osm_id,*boxes in members:
        outline=Polygon(ways[osm_id or way])
        idx=min(parts,key=lambda i:parts[i].symmetric_difference(outline).area)
        assert parts[idx].symmetric_difference(outline).area<.025*outline.area,role
        p=parts.pop(idx)
        key=','.join(str(round(a*10)) for a in p.bounds)
        group.append([key,role])
        inside=contains_xy(p.buffer(-.65),x,z)&(roof>0)
        samples=[]
        for box in boxes or [None]:
            hit=inside
            if box:
                x1,z1,x2,z2=box
                hit=inside&(x>=x1)&(x<x2)&(z>=z1)&(z<z2)
            assert hit.sum()>=8,role
            rise=round(float(np.median(roof[hit])-np.median(street)),1)
            samples.append(dict(box=box,cells=int(hit.sum()),rise=rise))
        survey[role]=dict(way=osm_id or way,curb=curb,groundCells=len(street),samples=samples)
    models.append(dict(name=name,way=way,parts=group))


building('Wallace F. Bennett Federal Building',595951312,(39,1181),
         ('bennett',595951312,(55,1167,134,1174),(62,1176,77,1197),(125,1191,132,1199),(43,1172,45,1186)))
building('102 Tower',595951268,(197,1155),
         ('tower',595951268,(160,1161,172,1166),(160,1180,178,1197),(193,1166,201,1177),(195,1205,199,1210)))
building('Federal block parking',595951309,(119,1235),
         ('northGarage',595951309,(83,1240,152,1257),(156,1240,159,1247),(96,1262,128,1275)))
building('Liberty Crest',595951948,(224,1287),
         ('crest',1509648864,(164,1246,211,1262),(201,1277,215,1293)),
         ('courtN',1509648865),('courtS',1509648866))
building('Liberty Sky',835836211,(15,1291),
         ('sky',835836211,(21,1283,30,1299),(37,1281,42,1298),(46,1284,64,1297),(65,1281,69,1297)))
building('Liberty Sky parking',1319342081,(122,1311),('skyGarage',1319342081))
building('Maverik Base Camp',595951347,(15,1344),
         ('maverik',595951347,(21,1328,27,1354),(31,1332,42,1352)))
building('123 East 200 South',595951831,(79,1365),('la',595951831))
building('200 South parking',595951280,(117,1365),
         ('southGarage',595951280,(94,1343,139,1352),(92,1354,96,1359),(139,1353,141,1359),(94,1317,112,1331)))
building('149 East 200 South',595952121,(154,1365),('barX',595952121,(143,1345,166,1359)))
building('Beer Bar',595951897,(175,1365),('beer',595951897))
building('165 East 200 South',595951998,(188,1365),('johnny',595951998))
building('Stratford Apartments',595951866,(206,1365),('stratford',595951866))
assert not parts,parts.keys()


def compact(a):
    return json.dumps(a,ensure_ascii=False,separators=(',',':'))
(out/'bennett.json').write_text('{\n  "id": "'+block['id']+'",\n  "buildings": [\n    '+
        ',\n    '.join(map(compact,models))+'\n  ]\n}\n')
(base/'docs/blocks/bennett-heights.json').write_text('{\n  '+
        ',\n  '.join(compact(k)+':'+compact(v) for k,v in survey.items())+'\n}\n')
print({k:[s['rise'] for s in row['samples']] for k,row in survey.items()})

fixtures=[]
entries={}
lamps=[]
border=Polygon(block['ring'])
walls=union_all([poly(i) for i in block['buildings']])
types={'bench':'bench','bicycle_parking':'rack','waste_basket':'bin','recycling':'recycle',
       'drinking_water':'fountain','bicycle_rental':'dock'}
for node in osm.findall('node'):
    key=node.get('id')
    px,pz=points[key]
    tags={t.get('k'):t.get('v') for t in node.findall('tag')}
    if not border.contains(Point(px,pz)) or tags.get('access')=='private':continue
    if tags.get('entrance')=='yes' or tags.get('amenity')=='parking_entrance':
        entries[key]=[px,pz]
    if tags.get('highway')=='street_lamp':
        dx,dz=0,1
        lamps.extend([round(px*10),round(pz*10),dx*100,dz*100])
    kind=types.get(tags.get('amenity'))
    if tags.get('barrier')=='bollard':kind='bollard'
    if tags.get('vending')=='parking_tickets':kind='meter'
    if tags.get('emergency')=='fire_hydrant':kind='hydrant'

    if tags.get('highway')=='bus_stop':kind='bus'
    if tags.get('amenity')=='post_box':kind='mailbox'
    if tags.get('amenity')=='fountain':kind='basin'
    if tags.get('man_made')=='charge_point':kind='charger'
    if not kind or walls.contains(Point(px,pz)):continue
    item=dict(id=int(key),type=kind,x=px,z=pz)
    if kind in ('rack','dock'):item['capacity']=int(tags.get('capacity',2))
    if kind=='bus':item['code']=tags['ref']
    fixtures.append(item)
print(len(fixtures),'fixtures,',len(lamps)//4,'lamps')
access=[756842503,756842504,756842506,756842507,1101786248,1123279324,1123279326,
        1123279327,1505905358,1505905359]
areas=[1182076131,1182076132,1182077548]
street=dict(fixtures=fixtures,entries=entries,lamps=lamps,
            access=[ways[i] for i in access],lots=[ways[i] for i in areas],
            shelter=ways[1442499316],canopies=[ways[1319342079],ways[1319342080]])
(out/'bennett-street.json').write_text(compact(street).replace('},{"id":','},\n{"id":')+'\n')
