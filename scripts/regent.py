# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pyproj", "shapely>=2"]
# ///
"""Reconcile the Regent Street block with the OSM extract and USGS surface.
Run before canopy.py and blocks.py with the same SLC_CACHE as geo.py.
"""
import json, os
from pathlib import Path
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET
import numpy as np
from pyproj import Transformer
from shapely import Point, Polygon, contains_xy, union_all

base=Path(__file__).resolve().parents[1]
cache=Path(os.environ.get('SLC_CACHE','.local/geo'))
out=base/'src/city/blocks'
data=json.loads((base/'public/geo/slc.json').read_text())
atlas=json.loads((base/'public/blocks/data.json').read_text())['central']
block=next(b for b in atlas['blocks'] if b['id']=='central--123-1260')
border=Polygon(block['ring'])
source=cache/'regent.osm'
if not source.exists():
    url='https://api.openstreetmap.org/api/0.6/map?bbox=-111.89112,40.76494,-111.88822,40.76722'
    with urlopen(Request(url,headers={'User-Agent':'slcgta.dev (github.com/masonearl/slcgta)'}),timeout=40) as r:
        source.write_bytes(r.read())
osm=ET.parse(source)
def local(lon,lat):
    return (lon+111.88821725)*84417.566,(40.77743235-lat)*111049.61
nodes={int(e.get('id')):tuple(round(n,2) for n in local(float(e.get('lon')),float(e.get('lat')))) for e in osm.findall('node')}
ways={int(e.get('id')):[nodes[int(n.get('ref'))] for n in e.findall('nd')] for e in osm.findall('way')}
def outline(i):
    a=data['buildings'][i]
    return Polygon([(x/10,z/10) for x,z in zip(a[3::2],a[4::2])])
parts={i:outline(i) for i in block['buildings']}
walls=union_all(list(parts.values()))
E,N=Transformer.from_crs(4326,6341,always_xy=True).transform(-111.88821725-123/84417.566,40.77743235-1260/111049.61)
east,north=np.meshgrid(np.arange(int(E)-145,int(E)+145),np.arange(int(N)-145,int(N)+145))
x,z=local(*Transformer.from_crs(6341,4326,always_xy=True).transform(east+.5,north+.5))
def grid(field):
    tiles=np.hstack([np.load(cache/f'{i}13.npz')[field] for i in [24,25]])
    return tiles[4513999-north,east-424000]
ground,roof=grid('ground'),grid('roof')
models=[]
survey={}
def building(name,parent,curb,*members):
    street=ground[((x-curb[0])**2+(z-curb[1])**2<=36)&(ground>0)]
    assert len(street)>20,(name,len(street))
    group=[]
    for role,way,*boxes in members:
        shape=Polygon(ways[way or parent])
        i=min(parts,key=lambda i:shape.symmetric_difference(parts[i]).area)
        p=parts.pop(i)
        assert shape.symmetric_difference(p).area<.025*p.area,(i,role)
        key=','.join(str(round(a*10)) for a in p.bounds)
        group.append([key,role])
        samples=[]
        mask=contains_xy(p.buffer(-.65),x,z)&(roof>0)
        for box in boxes or [None]:
            match=mask
            if box:
                l,t,r,b=box
                match=mask&(x>=l)&(x<r)&(z>=t)&(z<b)
            assert match.sum()>=6,(role,box,match.sum())
            rise=round(float(np.median(roof[match])-np.median(street)),1)
            samples.append(dict(box=box,cells=int(match.sum()),rise=rise))
        survey[role]=dict(way=way or parent,curb=curb,groundCells=len(street),samples=samples)
    models.append(dict(name=name,way=parent,parts=group))

building('111 Main',445788207,(-229,1177),('main',None))
building('Brownstone 22',431093728,(-170,1155),('brown',None))
building('110 Regent',224509151,(-150,1155),('dispatch',None))
building('100 South at Regent',227854249,(-112,1154),('grille',None))
building('Federal Reserve branch',227685038,(-17,1188),('reserve',None))
building('Orpheum · 132 State',227685039,(-17,1257),('work',None))
building('Zim’s building',232903277,(-17,1280),('zim',None))
building('Jeanie’s Smoke Shop',232903276,(-17,1294),('jeanie',None))
building('Pawn Brokers Exchange',227685040,(-17,1302),('pawn',None))
building('Astra Tower',995054717,(-35,1367),('podium',1434208036,(-70,1310,-46,1333)),('wing',1434208034),('astra',1434208035))
building('Regent Street Garage',995054726,(-132,1243),('regent',None))
building('165 Regent',1318910370,(-134,1317),('press',None))
building('Walker Center Garage',227685037,(-152,1367),('parking',None))
building('Walker Center',223918433,(-228,1349),('walker',1434182331),('tower',1434182332),
         ('beacon',1434182333),('annex',1434182334),('rear',1434182335))
building('Salt Lake Herald',224554409,(-228,1329),('herald',None))
building('First National Bank · Three Pines',224554408,(-228,1315),('pines',None))
building('159 Main',1161196159,(-228,1306),('bank',None))
building('Eva’s Bakery',1161196158,(-228,1298),('eva',None))
building('Tracy Loan & Trust',224554406,(-228,1290),('tracy',None))
building('Regent Walk storefront',361084609,(-228,1282),('walk',None))
building('Ezra Thompson Building',224554407,(-229,1259),('tribune',None,(-222,1251,-206,1268),(-201,1252,-179,1269)))
building('Eccles Theater',537033478,(-230,1225),('eccles',None,(-222,1200,-175,1245),(-170,1204,-151,1242),(-155,1243,-141,1269),(-149,1200,-142,1225)))
assert not parts,parts.keys()
def compact(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'))
(out/'regent.json').write_text('{\n  "id": "'+block['id']+'",\n  "buildings": [\n    '+
        ',\n    '.join(map(compact,models))+'\n  ]\n}\n')
(base/'docs/blocks/regent-heights.json').write_text('{\n  '+
        ',\n  '.join(compact(k)+':'+compact(v) for k,v in survey.items())+'\n}\n')
print({k:[s['rise'] for s in row['samples']] for k,row in survey.items()})
fixtures=[]
entries={}
lamps=[]
types={'bicycle_parking':'rack','waste_basket':'bin','recycling':'recycle','drinking_water':'fountain'}
for node in osm.findall('node'):
    key=int(node.get('id'))
    px,pz=nodes[key]
    tags={t.get('k'):t.get('v') for t in node.findall('tag')}
    if not border.contains(Point(px,pz)) or tags.get('access')=='private':continue
    if tags.get('entrance') or tags.get('amenity')=='parking_entrance' or tags.get('highway')=='elevator':
        entries[key]=[px,pz]
    if tags.get('highway')=='street_lamp':
        dx,dz=(-100,0) if pz<1365 else (0,100)
        lamps.extend([round(px*10),round(pz*10),dx,dz])
    kind=types.get(tags.get('amenity'))
    if tags.get('barrier')=='bollard':kind='bollard'
    if tags.get('vending')=='parking_tickets':kind='meter'
    if tags.get('emergency')=='fire_hydrant':kind='hydrant'
    if tags.get('highway')=='bus_stop':kind='bus'
    if tags.get('information')=='board' or tags.get('historic')=='monument':kind='marker'
    if not kind or walls.contains(Point(px,pz)):continue
    item=dict(id=key,type=kind,x=px,z=pz)
    if kind=='rack':item['capacity']=int(tags.get('capacity',2))
    if kind=='bus':item['code']=tags['ref']
    fixtures.append(item)
print(len(fixtures),'fixtures,',len(lamps)//4,'lamps')
access=[773911139,995054720,995054721,995054722,995054723,995054724,1396065076,1436937300]
street=dict(fixtures=fixtures,entries=entries,lamps=lamps,
    access=[ways[i] for i in access],lots=[ways[i] for i in [1236717503,1396065075]],
    site=ways[1318910371],plum=[ways[361937838],ways[1356220123]],regent=ways[1090197062],walk=ways[1313092859])
(out/'regent-street.json').write_text(compact(street).replace('},{"id":','},\n{"id":')+'\n')
