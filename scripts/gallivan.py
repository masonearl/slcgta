# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "rasterio", "scipy", "shapely>=2", "pyproj", "laspy[lazrs]"]
# ///
"""Survey Gallivan Center, using the street atlas and both sides of USGS tile line 4513000."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.request import Request, urlopen
import numpy as np
from pyproj import Transformer
from shapely import Polygon, Point, contains_xy, union_all
from geo import CACHE, download, X, Z, LON, LAT
from lidar_tile import lidar_tile

root=Path(__file__).resolve().parents[1]
out=root/'src/city/blocks'
city=json.loads((root/'public/geo/slc.json').read_text())
atlas=json.loads((root/'public/blocks/data.json').read_text())['central']
block=next(b for b in atlas['blocks'] if b['id']=='central--122-1497')
border=Polygon(block['ring'])
source=CACHE/'gallivan.osm'
if not source.exists():
    url='https://api.openstreetmap.org/api/0.6/map?bbox=-111.89111,40.76278,-111.888195,40.76507'
    with urlopen(Request(url,headers={'User-Agent':'slcgta.dev (github.com/masonearl/slcgta)'}),timeout=45) as r:
        source.write_bytes(r.read())
osm=ET.parse(source)
def local(lon,lat):
    return (lon-LON)*X,(LAT-lat)*Z
nodes={int(e.get('id')):tuple(round(n,2) for n in local(float(e.get('lon')),float(e.get('lat')))) for e in osm.findall('node')}
ways={int(e.get('id')):[nodes[int(n.get('ref'))] for n in e.findall('nd')] for e in osm.findall('way')}
def outline(i):
    a=city['buildings'][i]
    return Polygon([(x/10,z/10) for x,z in zip(a[3::2],a[4::2])])
parts={i:outline(i) for i in block['buildings']}
walls=union_all(list(parts.values()))
models=[]
survey={}
def building(name,parent,curb,*members):
    group=[]
    for role,way in members:
        shape=Polygon(ways[way or parent])
        i=min(parts,key=lambda i:shape.symmetric_difference(parts[i]).area)
        polygon=parts.pop(i)
        assert shape.symmetric_difference(polygon).area<.025*polygon.area or shape.hausdorff_distance(polygon)<.09,(i,role)
        if role=='hall':polygon=shape
        key=','.join(str(round(a*10)) for a in outline(i).bounds)
        group.append([key,role])
        survey[role]=dict(way=way or parent,curb=curb,index=i,polygon=polygon)
    models.append(dict(name=name,way=parent,parts=group))
building('One Utah Center',33193517,(-228,1427),
         *[(name,1434211218+i) for i,name in enumerate(('utahLobby','utahEast','utahNorth'))],
         *[(name,1436840884+i) for i,name in enumerate(('pyramid','glassSW','glassNE','gableN','gableE','gableS',
                                                     'gableW','stepSW','stepSE','stepE','stepNE'))])
building('Gallivan kiosk',1413595294,(-168,1395),('kiosk',None))
building('Gallivan Hall',224248581,(-93,1396),('hall',None))
building('Marriott City Center',223923170,(-16,1458),('marriott',None))
building('Gallivan stage',224248582,(-113,1499),('stage',None))
building('Gallivan Avenue shops',431076392,(-104,1521),('cafes',None))
building('Brooks Arcade',1305347831,(-17,1571),('brooks',None))
building('Broadway garage',172283998,(-114,1607),('deck',None))
building('Wells Fargo Center',238255654,(-229,1555),('wells',33192595),
         ('south2',537032597),('south3',537032625),('south4',537032669),('rotunda',1433954707),
         ('shoulderN',1433954708),('shoulderS',1434284728),('south1',1434284729),('north2',1434284730),
         ('north3',1434284731),('north4',1434284732),('drum',1441743870))
assert not parts,parts.keys()
def compact(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'))
fixtures=[]
lamps=[]
entries={}
types={'bicycle_parking':'rack','waste_basket':'bin','recycling':'recycle','bench':'bench','drinking_water':'fountain',
       'bicycle_rental':'dock','charging_station':'charger'}
def facing(x,z):
    if z<1400:return (0,-100)
    if z>1601:return (0,100)
    if x< -222 or -178<x< -162 and z>1546:return (-100,0)
    if x> -23:return (100,0)
    if 1520<=z<1541:return (0,100 if z<1529.5 else -100)
    if -96<x< -66:return (-100,0)
    return (100,0)
for node in osm.findall('node'):
    key=int(node.get('id'))
    px,pz=nodes[key]
    t={a.get('k'):a.get('v') for a in node.findall('tag')}
    if not border.contains(Point(px,pz)) or t.get('access')=='private':continue
    dx,dz=facing(px,pz)
    if t.get('highway')=='street_lamp':
        lamps.extend([round(px*10),round(pz*10),dx,dz])
    if t.get('entrance') or t.get('amenity')=='parking_entrance':entries[key]=[px,pz]
    kind=types.get(t.get('amenity'))
    if t.get('highway')=='bus_stop':kind='bus'
    if t.get('emergency')=='fire_hydrant':kind='hydrant'
    if t.get('barrier')=='bollard':kind='bollard'
    if t.get('vending')=='newspapers':kind='news'
    if not kind or walls.contains(Point(px,pz)):continue
    item=dict(id=key,type=kind,x=px,z=pz,dir=[dx,dz])
    if kind=='rack':item['capacity']=int(t.get('capacity',2))
    if kind=='bus':item['code']=t['ref']
    fixtures.append(item)
def outlines(*ids):
    return [ways[i] for i in ids]
street=dict(fixtures=fixtures,entries=entries,lamps=lamps,
    rink=ways[224248583],hall=ways[224248581],link=ways[1434284733],
    pads=outlines(1270798595,1270798596),
    walks=outlines(106622665,361937842,361950621,361950624,361950625,361950626,361950627,361950628,
                   361950631,361950659,1305347818,1305347819),
    plazas=outlines(361937840,361937849,361937851,361950622,361950657),
    stairs=outlines(361937844,361950660,361950661,361950662,*range(361950636,361950640),
                    *range(361950645,361950652),370761265,*range(370761266,370761273)),
    green=outlines(425341216,425341217,1413595292,1413595293,1413595295),
    parking=outlines(1523601833,1523601834,1523601835),drives=outlines(1025905878,1235558290,361937845))
print(len(fixtures),'fixtures,',len(lamps)//4,'lamps',len(entries),'entries')
(out/'gallivan.json').write_text('{\n  "id": "'+block['id']+'",\n  "buildings": [\n    '+
        ',\n    '.join(map(compact,models))+'\n  ]\n}\n')
(out/'gallivan-street.json').write_text(compact(street).replace('},{"id":','},\n{"id":')+'\n')
# Sample in the projected grid. This block straddles both tile lines.
E,N=Transformer.from_crs(4326,6341,always_xy=True).transform(LON-122/X,LAT-1497/Z)
east,north=np.meshgrid(np.arange(int(E)-141,int(E)+141),np.arange(int(N)-141,int(N)+141))
x,z=local(*Transformer.from_crs(6341,4326,always_xy=True).transform(east+.5,north+.5))
ground=np.zeros_like(x)
roof=np.zeros_like(x)
for e in (24,25):
    for n in (12,13):
        mask=(north//1000==4500+n)&(east//1000==400+e)
        if not mask.any():continue
        with np.load(lidar_tile(CACHE,download,e,n)) as tile:
            for values,field in [(ground,'ground'),(roof,'roof')]:
                values[mask]=tile[field][999-north[mask]%1000,east[mask]%1000]
for role,record in survey.items():
    px,pz=record['curb']
    streetGround=ground[((x-px)**2+(z-pz)**2<=36)&(ground>0)]
    shape=record.pop('polygon')
    def sample(box=None):
        cells=shape.buffer(-.28)
        if box:
            from shapely import box as rectangle
            cells=cells.intersection(rectangle(*box))
        mask=contains_xy(cells,x,z)&(roof>0)
        assert len(streetGround)>12 and mask.sum()>=4,(role,box,len(streetGround),mask.sum())
        rise=round(float(np.median(roof[mask])-np.median(streetGround)),1)
        return dict(box=box,cells=int(mask.sum()),rise=rise)
    samples=[sample()]
    if role=='marriott':
        samples.extend(sample(box) for box in [[-40,1403,-26,1486],[-50,1491,-29,1514],[-39,1491,-25,1504]])
    if role=='stage':
        samples.extend(sample(box) for box in [[-116,1473,-106,1490],[-104,1476,-100,1493]])
    record.update(groundCells=len(streetGround),samples=samples)
    print(role,record['index'],[(s['rise'],s['cells']) for s in samples])
(root/'docs/blocks/gallivan-heights.json').write_text('{\n  '+
        ',\n  '.join(compact(k)+':'+compact(v) for k,v in survey.items())+'\n}\n')
