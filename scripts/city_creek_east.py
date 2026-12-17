# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pyproj", "shapely>=2"]
# ///
"""Build the East Block inventory from geo.py and an OSM snapshot."""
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
block=json.loads((base/'public/blocks/data.json').read_text())['central']['blocks'][1]
project=Transformer.from_crs(4326,6341,always_xy=True)
def utm(x,z):
    return project.transform(-111.88821725+x/84417.566,40.77743235-z/111049.61)
E,N=utm(-130,1020)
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

assert block['id']=='central--122-1018'
out=base/'src/city/blocks'
source=cache/'city-creek-east.osm'
if not source.exists():
    url='https://api.openstreetmap.org/api/0.6/map?bbox=-111.89106,40.76718,-111.88823,40.76934'
    with urlopen(Request(url, headers={'User-Agent':'slcgta.dev (github.com/masonearl/slcgta)'})) as response:
        source.write_bytes(response.read())
osm=ET.parse(source)
points={e.get('id'):(round((float(e.get('lon'))+111.88821725)*84417.566,2),
                     round((40.77743235-float(e.get('lat')))*111049.61,2)) for e in osm.findall('node')}
ways={int(w.get('id')):[points[n.get('ref')] for n in w.findall('nd')] for w in osm.findall('way')}

# Use the original polygons for comparison. The food court opening splits
# its shell into two residual polygons, verified separately against the parent.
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
        if not osm_id:
            # Generated cutouts of the covered public passage.
            candidates=[i for i,p in parts.items() if outline.buffer(.25).contains(p)]
            idx=next(i for i in candidates if role=='courtWest' or (parts[i].centroid.y<980)==(role=='courtNorth'))
        else:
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

building('Zions Bank Building',33192016,(-230,932),
         ('zions',33192016,(-221,918,-161,943),(-204,930,-179,937),(-217,923,-214,938)))
building('Macy’s · ZCMI front',224666642,(-230,971),
         ('macys',224666642,(-219,948,-147,968),(-198,978,-146,997)))
building('Kirton McConkie · 50 East South Temple',1318908411,(-130,916),
         ('fifty',1318908411,(-149,928,-119,936),(-132,947,-118,958)))
building('World Trade Center · Eagle Gate Tower',1281061870,(-74,915),
         ('eagleWest',1434288205),('eagleCore',1433957387,(-85,923,-83,962),(-79,923,-77,962)),
         ('eagleEast',1318908408),('terraceNW',1433957388),('terraceN',1434288208),
         ('terraceNE',1434288207),('terraceMid',1434288210),('terraceStep',1434288209),
         ('terraceEdge',1434288206),('terraceHigh',1433957390),('terraceEast',1433957389),
         ('terraceGarage',1318908410))
building('City Creek food court',1281061866,(-17,980),('courtNorth',None),('courtSouth',None))
building('City Creek · food court return',1281061865,(-110,1005),('courtWest',None))
building('KeyBank Tower',1281061869,(-16,1010),('key',1434288211),('keyBase',1434288212))
building('Mountain States Telephone & Telegraph',33192198,(-17,1106),('exchange',33192198,(-62,1068,-25,1108),(-73,1079,-66,1090)))
building('100 South · service wing',1025251117,(-87,1126),('service',1025251117))
building('The Cheesecake Factory',230153664,(-114,1126),('cheesecake',230153664))
building('The Regent',157327544,(-161,1126),('regentLow',425352410),('regent',537184737),
         ('regentWest',1318908406),('regentEast',1318908407))
building('Deseret Building · First Security',33192119,(-225,1119),
         ('deseret',33192119,(-221,1110,-199,1118),(-219,1099,-212,1107)))
building('Main Street · south shop',415547803,(-229,1093),('mainShop',415547803))
building('City Creek Center · south wing',224666641,(-230,1063),('south',224666641))
assert not parts,parts.keys()

def compact(a):
    return json.dumps(a,ensure_ascii=False,separators=(',',':'))
(out/'city-creek-east.json').write_text('{\n  "id": "'+block['id']+'",\n  "buildings": [\n    '+
        ',\n    '.join(map(compact,models))+'\n  ]\n}\n')
(base/'docs/blocks/city-creek-east-heights.json').write_text('{\n  '+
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
        dx,dz=(-1,0) if px< -225 else (0,1 if pz>1100 else -1)
        lamps.extend([round(px*10),round(pz*10),dx*100,dz*100])
    kind=types.get(tags.get('amenity'))
    if tags.get('barrier')=='bollard':kind='bollard'
    if tags.get('vending')=='parking_tickets':kind='meter'
    if tags.get('emergency')=='fire_hydrant':kind='hydrant'
    # UTA 2026 DEC_20261216 omits the bare eastbound pole at South
    # Temple/Main (126521). Retain the mapped State Street stop only.
    if tags.get('highway')=='bus_stop' and tags.get('ref')=='101604':kind='bus'
    if key=='12264579405':kind='sculpture'
    if tags.get('information') in ('map','board'):kind='directory'
    if not kind or walls.contains(Point(px,pz)):continue
    item=dict(id=int(key),type=kind,x=px,z=pz)
    if kind in ('rack','dock'):item['capacity']=int(tags.get('capacity',2))
    if kind=='bus':item['code']=tags['ref']
    fixtures.append(item)
cover=Polygon(ways[1525349226]).centroid
fixtures.append(dict(id=1525349226,type='shelter',x=round(cover.x,2),z=round(cover.y,2)))
print(len(fixtures),'fixtures,',len(lamps)//4,'lamps')
street=dict(fixtures=fixtures,entries=entries,lamps=lamps,
            access=[ways[i] for i in [425372763,1505900955]])
(out/'city-creek-street.json').write_text(compact(street).replace('},{"id":','},\n{"id":')+'\n')
