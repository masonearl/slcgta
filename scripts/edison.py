# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "rasterio", "scipy", "shapely>=2", "pyproj", "laspy[lazrs]"]
# ///
"""Survey Block 5, using the street atlas and both sides of USGS tile line 4513000."""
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
block=next(b for b in atlas['blocks'] if b['id']=='central-123-1498')
border=Polygon(block['ring'])
source=CACHE/'edison.osm'
if not source.exists():
    url='https://api.openstreetmap.org/api/0.6/map?bbox=-111.88819,40.76278,-111.88533,40.76507'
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
        # geo.py simplified a 1.5 m step at the back of Cramer House.
        # Keep its full mapped outline for the model and ground contact.
        assert shape.symmetric_difference(polygon).area<(.07 if role=='cramer' else .025)*polygon.area,(i,role)
        if role in ('cramer','tailor'):polygon=shape
        key=','.join(str(round(a*10)) for a in outline(i).bounds)
        group.append([key,role])
        survey[role]=dict(way=way or parent,curb=curb,index=i,polygon=polygon)
    models.append(dict(name=name,way=parent,parts=group))
building('Second + State · 215 S State',595952093,(14,1426),
         *[(name,1434517803+i) for i,name in enumerate(('office','officeEast','officeWest','officeCorner','officeStep','officeInset','atrium','officeRear','terrace','stairs'))])
building('215 Parking Garage',595951307,(78,1396),('parking',None))
building('BMO',595951267,(118,1397),('bank',None))
building('Gossip Kitchen',595951500,(148,1395),('gossip',None))
building('FICE Gallery',595951886,(162,1395),('fice',None))
building('166 East 200 South',595951846,(184,1395),('store',None))
building('theRANDI',1076463034,(226,1421),('randi',None))
building('200 South transit shelter',1525347747,(211,1394),('shelter',None))
building('Sailor Tailor',595951547,(139,1434),('tailor',None))
building('217 Edison',595951417,(139,1448),('cottage',None))
building('Edison rear outbuilding',595952113,(139,1448),('shed',None))
building('Franklin Ave',595951421,(139,1487),('franklin',None))
building('228 Edison',595951664,(139,1475),('edison',None))
building('Diabolical Records',595951206,(139,1497),('records',None))
building('242 Edison',595952106,(139,1508),('row',None))
building('Roctaco',595952054,(139,1519),('taco',None))
building('252 Edison',595951139,(139,1528),('corner',None))
building('Cramer House',595951670,(91,1504),('cramer',None))
building('The Aster · north',1147771471,(14,1499),('aster',None))
building('The Aster · south',1147771473,(14,1537),('asterSouth',None))
building('Broadway Centre',595951078,(41,1607),
         *[(name,1441741900+i) for i,name in enumerate(('cinemas','crown','curve','broadway','stepNW','stepN','stepE','stepSE'))])
building('Broadway Center Garage',1082159555,(109,1608),('deck',None))
building('Downtown Liquor & Wine Store',1313099156,(155,1607),('wine',None))
building('Salt Lake Rug Company',595952037,(183,1607),('rug',None))
building('Broadway vintage shops',595951151,(210,1607),('vintage',None))
assert not parts,parts.keys()
def compact(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'))
fixtures=[]
lamps=[]
entries={}
types={'bicycle_parking':'rack','waste_basket':'bin','recycling':'recycle','bench':'bench','post_box':'mailbox'}
for node in osm.findall('node'):
    key=int(node.get('id'))
    px,pz=nodes[key]
    t={a.get('k'):a.get('v') for a in node.findall('tag')}
    if not border.contains(Point(px,pz)) or t.get('access')=='private':continue
    if t.get('highway')=='street_lamp':
        dx,dz=(0,-100) if pz<1400 else (0,100) if px>18 else (-100,0)
        lamps.extend([round(px*10),round(pz*10),dx,dz])
    if t.get('entrance') or t.get('amenity')=='parking_entrance':entries[key]=[px,pz]
    kind=types.get(t.get('amenity'))
    if t.get('highway')=='bus_stop':kind='bus'
    if t.get('emergency')=='fire_hydrant':kind='hydrant'
    if t.get('barrier')=='bollard':kind='bollard'
    if t.get('vending') in ('parking_tickets','newspapers','excrement_bags'):
        kind={'parking_tickets':'meter','newspapers':'news','excrement_bags':'bags'}[t['vending']]
    if not kind or walls.contains(Point(px,pz)):continue
    item=dict(id=key,type=kind,x=px,z=pz)
    if kind=='rack':item['capacity']=int(t.get('capacity',2))
    if kind=='bus':item['code']=t['ref']
    fixtures.append(item)
def outlines(*ids):
    return [ways[i] for i in ids]
street=dict(fixtures=fixtures,entries=entries,lamps=lamps,
    shelters=outlines(1525347744,1525347747),platforms=outlines(1303311884,1302945081),
    lots=outlines(537696730,769708054,769708055,769708056,1313099157),
    access=outlines(758026799,758026800,1082159553,1158565071,1211956597,1313099159,1313099160,
                    1313099161,1313099163,1313099164,1314345369,1314345370,1314345371,1314345372,1505905356),
    walks=outlines(1189279697,1189279698,1313099162),plazas=outlines(1147771472,1235554740),
    site=ways[1114744470],returns=dict(cramer=ways[595951670],tailor=ways[595951547]))
print(len(fixtures),'fixtures,',len(lamps)//4,'lamps',len(entries),'entries')
# Sample cell centres in UTM before converting back to the game's local axes.
E,N=Transformer.from_crs(4326,6341,always_xy=True).transform(LON+123/X,LAT-1498/Z)
east,north=np.meshgrid(np.arange(int(E)-141,int(E)+141),np.arange(int(N)-141,int(N)+141))
x,z=local(*Transformer.from_crs(6341,4326,always_xy=True).transform(east+.5,north+.5))
def grid(field):
    out=np.zeros_like(x)
    for n in (12,13):
        select=(north//1000==4500+n)&(east//1000==425)
        with np.load(lidar_tile(CACHE,download,25,n)) as tile:
            out[select]=tile[field][999-north[select]%1000,east[select]%1000]
    return out
ground,roof=grid('ground'),grid('roof')
for role,record in survey.items():
    px,pz=record['curb']
    streetGround=ground[((x-px)**2+(z-pz)**2<=36)&(ground>0)]
    polygon=record.pop('polygon')
    mask=contains_xy(polygon.buffer(-.28),x,z)&(roof>0)
    assert len(streetGround)>12 and mask.sum()>=4,(role,len(streetGround),mask.sum())
    rise=round(float(np.median(roof[mask])-np.median(streetGround)),1)
    record.update(groundCells=len(streetGround),samples=[dict(box=None,cells=int(mask.sum()),rise=rise)])
    # The 2023 surface predates this canopy. Preserve the raw cells for
    # auditing and keep this pavement return out of the roof-height index.
    if role=='shelter':record['exclude']='Ground return before the transit shelter was built'
    print(role,record['index'],rise,int(mask.sum()))
(out/'edison.json').write_text('{\n  "id": "'+block['id']+'",\n  "buildings": [\n    '+
        ',\n    '.join(map(compact,models))+'\n  ]\n}\n')
(out/'edison-street.json').write_text(compact(street).replace('},{"id":','},\n{"id":')+'\n')
(root/'docs/blocks/edison-heights.json').write_text('{\n  '+
        ',\n  '.join(compact(k)+':'+compact(v) for k,v in survey.items())+'\n}\n')
