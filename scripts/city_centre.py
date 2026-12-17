# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "rasterio", "scipy", "shapely>=2", "pyproj", "laspy[lazrs]"]
# ///
"""Reconcile the City Centre block with the atlas and sample USGS roof elevations."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.request import Request, urlopen
import numpy as np
from pyproj import Transformer
from shapely import Polygon, Point, LineString, box as rectangle, contains_xy, union_all
from geo import CACHE, download, X, Z, LON, LAT
from lidar_tile import lidar_tile

root=Path(__file__).resolve().parents[1]
out=root/'src/city/blocks'
city=json.loads((root/'public/geo/slc.json').read_text())
atlas=json.loads((root/'public/blocks/data.json').read_text())['central']
block=next(b for b in atlas['blocks'] if b['id']=='central-123-1742')
border=Polygon(block['ring'])
source=CACHE/'city-centre.osm'
if not source.exists():
    url='https://api.openstreetmap.org/api/0.6/map?bbox=-111.88819,40.76066,-111.88532,40.76280'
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
        key=','.join(str(round(a*10)) for a in outline(i).bounds)
        group.append([key,role])
        survey[role]=dict(way=way or parent,curb=curb,index=i,polygon=polygon)
    models.append(dict(name=name,way=parent,parts=group))

building('Brighton Bank Building',595951889,(16,1654),('brighton',None),('drive',595951852))
building('Olene S. Walker Building',595952138,(92,1638),('walker',None))
building('Heber M. Wells Building',595952140,(167,1638),('heber',None))
building('Metro Condominiums',224505513,(224,1750),('metro',None))
building('City Centre I',595951861,(166,1845),
         ('westEdge',1528300336),('westWing',1528300337),('eastEdge',1528300339),
         ('eastWing',1528300340),('tower',1528300341))
building('Mountain America Credit Union',172456538,(17,1710),('macu',None))
building('Questar Center · Enbridge',172456540,(19,1741),('gas',None))
assert not parts,parts.keys()
def compact(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'))
# The central tree extract ends at 40.761 degrees. Fill the remaining
# strip against the current bake, avoiding near-duplicates after rounding.
baked=set(zip(city['trees'][::2],city['trees'][1::2]))
extraTrees=[]
fixtures=[]
lamps=[]
pathLights=[]
entries={}
types={'bicycle_parking':'rack','waste_basket':'bin','recycling':'recycle','bench':'bench','drinking_water':'fountain',
       'bicycle_rental':'dock','charging_station':'charger'}
def facing(x,z):
    if z<1642:return (0,-100)
    if z>1841:return (0,100)
    if x<46 and z<1753 or x<20:return (-100,0)
    if x>210:return (100,0)
    if z>=1753:return (0,100)
    return (100 if x<121 else -100,0)
for node in osm.findall('node'):
    key=int(node.get('id'))
    px,pz=nodes[key]
    t={a.get('k'):a.get('v') for a in node.findall('tag')}
    if not border.contains(Point(px,pz)) or t.get('access')=='private':continue
    if t.get('natural')=='tree':
        x,z=round(px*10),round(pz*10)
        if not any((x+i,z+j) in baked for i in (-1,0,1) for j in (-1,0,1)):
            extraTrees.extend([x,z])
    dx,dz=facing(px,pz)
    if t.get('highway')=='street_lamp':
        if abs(px-118)<.2 and 1718<pz<1752:
            pathLights.append([px,pz])
        else:
            lamps.extend([round(px*10),round(pz*10),dx,dz])
    if t.get('entrance') or t.get('amenity') in ('parking_entrance','loading_dock'):entries[key]=[px,pz]
    kind=types.get(t.get('amenity'))
    if t.get('highway')=='bus_stop':kind='bus'
    if t.get('emergency')=='fire_hydrant':kind='hydrant'
    if t.get('barrier')=='bollard':kind='bollard'
    if t.get('vending')=='newspapers':kind='news'
    if t.get('vending')=='parking_tickets':kind='meter'
    if not kind or walls.contains(Point(px,pz)):continue
    item=dict(id=key,type=kind,x=px,z=pz,dir=[dx,dz])
    if kind=='rack':item['capacity']=int(t.get('capacity',2))
    if kind=='bus':item['code']=t['ref']
    fixtures.append(item)
def outlines(*ids):
    return [ways[i] for i in ids]

street=dict(fixtures=fixtures,entries=entries,lamps=lamps,pathLights=sorted(pathLights),extraTrees=extraTrees,
    deck=ways[396997393],
    canopies=outlines(1528300335,1528300338),
    lots=outlines(238225720,1236717504),
    planters=outlines(*range(1527555213,1527555221)),
    grass=outlines(410897561,1527555211,1527555212),
    walks=outlines(148470821,705003535,1305348503,1305348513,1305348515,1305348517,
                   1305348522,1527555204,1527555206,1527555208,1527555209),
    stairs=outlines(1305348511,1305348519,1527555205,1527555207,1528300343),
    drives=outlines(*range(631884979,631884984),756494307,756494308,756494309,761672669,
                    856231870,1505905363,*range(1527716681,1527716687),1528300342))
# Preserve the covered public walk through three ground-floor parts.
# At 400 South the path turns twice and exits down the mapped steps.
walk=LineString(ways[1305348517]+ways[1305348519][1:]).buffer(1.55,join_style='mitre')
street['passage']={}
for role in ('westEdge','westWing','tower'):
    shape=survey[role]['polygon'].difference(walk)
    pieces=list(shape.geoms) if hasattr(shape,'geoms') else [shape]
    assert all(p.is_valid and not p.interiors for p in pieces)
    street['passage'][role]=[[[round(v,3) for v in pt] for pt in p.exterior.coords[:-1]] for p in pieces]
    print(role,[round(p.area,2) for p in pieces])
print(len(fixtures),'fixtures,',len(lamps)//4,'lamps',len(pathLights),'walk lights',len(entries),'entries')
(out/'city-centre.json').write_text('{\n  "id": "'+block['id']+'",\n  "buildings": [\n    '+
        ',\n    '.join(map(compact,models))+'\n  ]\n}\n')
(out/'city-centre-street.json').write_text(compact(street).replace('},{"id":','},\n{"id":')+'\n')
# Sample in the projected grid. Use cell centres and clip to each individual footprint.
E,N=Transformer.from_crs(4326,6341,always_xy=True).transform(LON+123/X,LAT-1742/Z)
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
    def sample(box=None, footprint=shape):
        cells=footprint.buffer(-.28)
        if box:
            cells=cells.intersection(rectangle(*box))
        mask=contains_xy(cells,x,z)&(roof>0)
        assert len(streetGround)>12 and mask.sum()>=4,(role,box,len(streetGround),mask.sum())
        rise=round(float(np.median(roof[mask])-np.median(streetGround)),1)
        return dict(box=box,cells=int(mask.sum()),rise=rise)
    samples=[sample()]

    boxes={
        'heber':[[151,1652,183,1662],[151,1669,182,1689]],
        'walker':[[85,1664,100,1681]],
        'metro':[[154,1726,184,1742],[196,1765,215,1786]],
        'gas':[[39,1723,89,1747],[22,1746,30,1751]],
        'macu':[[23,1702,39,1714],[22,1717,30,1729]],
        'tower':[[161,1809,173,1817],[161,1824,163,1830]],
        'westWing':[[136,1798,143,1811]],
    }
    samples.extend(sample(box) for box in boxes.get(role,[]))
    # Low return between the two mapped outlines, at the Red Lotus storefront.
    if role=='gas':
        gap=[20.6,1730.2,30.8,1745]
        record['storefront']=sample(gap,rectangle(*gap))
    # The parking area is not tagged as a building. The lidar shows the
    # deck continuing east toward the return of the apartment wing.
    if role=='metro':
        record['deck']=sample(footprint=Polygon(street['deck']))
        extension=[177.38,1747,194.55,1781.05]
        record['annex']=sample(extension,rectangle(*extension))
    record.update(groundCells=len(streetGround),samples=samples)
    print(role,record['index'],[(s['rise'],s['cells']) for s in samples])
(root/'docs/blocks/city-centre-heights.json').write_text('{\n  '+
        ',\n  '.join(compact(k)+':'+compact(v) for k,v in survey.items())+'\n}\n')
