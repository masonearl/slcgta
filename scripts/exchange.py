# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "rasterio", "scipy", "shapely>=2", "pyproj", "laspy[lazrs]"]
# ///
"""Reconcile the Exchange Place block with the atlas and sample USGS roof elevations."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.request import Request, urlopen
import numpy as np
from pyproj import Transformer
from shapely.geometry.polygon import orient
from shapely import Polygon, Point, box as rectangle, contains_xy, union_all
from geo import CACHE, download, X, Z, LON, LAT
from lidar_tile import lidar_tile

root=Path(__file__).resolve().parents[1]
out=root/'src/city/blocks'
city=json.loads((root/'public/geo/slc.json').read_text())
atlas=json.loads((root/'public/blocks/data.json').read_text())['central']
block=next(b for b in atlas['blocks'] if b['id']=='central--122-1742')
border=Polygon(block['ring'])
source=CACHE/'exchange.osm'
if not source.exists():
    url='https://api.openstreetmap.org/api/0.6/map?bbox=-111.89111,40.76065,-111.88821,40.76281'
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
refined={}
def building(name,parent,curb,*members):
    group=[]
    for role,way in members:
        shape=Polygon(ways[way or parent])
        i=min(parts,key=lambda i:shape.symmetric_difference(parts[i]).area)
        polygon=parts.pop(i)
        # The baked simplifier cut through the Stock Exchange side returns.
        # Use the source ring for its roof, wall, collision and lidar mask together.
        if role=='stock':
            assert i==97 and shape.hausdorff_distance(polygon)<1.4
            refined[role]=ways[parent][:-1][::-1]
            polygon=shape
        assert shape.symmetric_difference(polygon).area<.025*polygon.area or shape.hausdorff_distance(polygon)<.09,(i,role)
        key=','.join(str(round(a*10)) for a in outline(i).bounds)
        group.append([key,role])
        survey[role]=dict(way=way or parent,curb=curb,index=i,polygon=polygon)
    models.append(dict(name=name,way=parent,parts=group))

building('Judge Building',35919377,(-204,1638),('judge',None))
building('Broadway shops',35919412,(-146,1638),('shops',None))
building('Broadway rear garage',1318246266,(-170,1674),('rear',None))
building('The 324 · Broadway Building',224505514,(-19,1655),('broadway',None))
building('State Street · On Top',227710708,(-18,1725),('ontop',None))
building('International · Pie Hole',227710705,(-18,1755),('pie',None))
building('Exchange Place garage',227710703,(-87,1771),('garage',None))
building('Salt Lake Stock and Mining Exchange',33193862,(-122,1771),('stock',None))
building('Cheers to You',230155432,(-226,1676),('cheers',None))
building('Eva',1528296047,(-226,1681),('eva',None))
building('Main Street · rebuild edge',1528296048,(-226,1686),('repair',None))
building('White Horse',1474206388,(-226,1706),('horse',None))
building('Utah Book & Magazine',230155287,(-226,1713),('books',None))
building('Bodega',1528296049,(-226,1720),('bodega',None))
building('Felt Building',224526148,(-226,1734),('felt',None))
building('Boston Building',224521587,(-226,1761),('boston',None))
building('Newhouse Building',224521586,(-227,1801),('newhouse',None))
building('New Grand Hotel',224526149,(-210,1847),('grand',None))
building('Commercial Club',224526153,(-144,1785),('club',None))
building('Boiler Room',1318245827,(-164,1784),('boiler',None))
building('Momo’s',981864883,(-150,1846),('momo',None))
building('Green Pig Pub',227710693,(-141,1846),('pig',None))
building('Newhouse Realty Building',227710678,(-71,1786),('realty',None))
building('Jackalope Lounge',1527740756,(-19,1821),('jack',None))
building('Hotel Plandome',224526151,(-33,1846),('hotel',None))
building('XMission',33193770,(-61,1846),('xmission',None))
building('Cactus Street offices',227710684,(-94,1846),('offices',None))
assert not parts,parts.keys()
def compact(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'))
# The central tree extract ends at 40.761 degrees. Fill the remaining
# strip against the current bake, avoiding near-duplicates after rounding.
baked=set(zip(city['trees'][::2],city['trees'][1::2]))
extraTrees=[]
fixtures=[]
lamps=[]
poles=[]
entries={}
types={'bicycle_parking':'rack','waste_basket':'bin','recycling':'recycle','bench':'bench','drinking_water':'fountain',
       'post_box':'mailbox','bicycle_rental':'dock','charging_station':'charger'}
def facing(x,z):
    if z<1642:return (0,-100)
    if z>1841:return (0,100)
    if x< -223:return (-100,0)
    if x> -21:return (100,0)
    if z<1789:return (0,100 if z<1779 else -100)
    return (100 if x< -122 else -100,0)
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
        lamps.extend([round(px*10),round(pz*10),dx,dz])
    if t.get('man_made')=='flagpole':poles.append([px,pz])
    if t.get('entrance') or t.get('amenity') in ('parking_entrance','loading_dock'):entries[key]=[px,pz]
    kind=types.get(t.get('amenity'))
    if t.get('highway')=='bus_stop':kind='bus'
    if t.get('information')=='board':kind='directory'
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

# The twin towers have a radius on the Main Street corner. Preserve the
# endpoints of the simplified chamfers. Approximate the intervening curve.
def ring(p):
    return [[round(x,3),round(z,3)] for x,z in orient(p,sign=-1).exterior.coords[:-1]]
for role in ('boston','newhouse'):
    pts=ring(survey[role]['polygon'])
    for j,(a,b) in enumerate(zip(pts,pts[1:]+pts[:1])):
        if min(a[0],b[0])< -223 and 3<abs(b[0]-a[0])<6:
            control=[min(a[0],b[0]),max(a[1],b[1]) if role=='boston' else min(a[1],b[1])]
            pts[j+1:j+1]=[[round(x*(1-t)**2+2*t*(1-t)*c+y*t*t,3) for x,y,c in zip(a,b,control)] for t in (.25,.5,.75)]
            break
    refined[role]=pts
    survey[role]['polygon']=Polygon(pts)
# Approximate the stepped rear walls from abrupt changes in the 1 m returns.
steps={}
for role,cut in {'judge':(-207,1659,-195,1675),'boston':(-207,1742,-175,1750),
                 'newhouse':(-205,1808,-174,1816),'grand':(-200,1812,-188,1829)}.items():
    p=survey[role]['polygon']
    steps[role]=dict(upper=ring(p.difference(rectangle(*cut))),low=ring(p.intersection(rectangle(*cut))))
street=dict(refined=refined,steps=steps,fixtures=fixtures,entries=entries,lamps=lamps,poles=poles,extraTrees=extraTrees,
    plaza=ways[705004089],grass=ways[144595750],lot=ways[1160526310],
    works=outlines(230155285,230155286,1318246267,1299689592),
    walks=outlines(410897375,700166503,705004082,705004087,1027023954,1027023955,1300634358),
    alley=ways[631884984],drive=ways[1283205750])
print(len(fixtures),'fixtures,',len(lamps)//4,'lamps',len(poles),'flagpoles',len(entries),'entries',len(extraTrees)//2,'additional trees')
(out/'exchange.json').write_text('{\n  "id": "'+block['id']+'",\n  "buildings": [\n    '+
        ',\n    '.join(map(compact,models))+'\n  ]\n}\n')
(out/'exchange-street.json').write_text(compact(street).replace('},{"id":','},\n{"id":')+'\n')
# Sample in the projected grid. Use cell centres and clip to each individual footprint.
E,N=Transformer.from_crs(4326,6341,always_xy=True).transform(LON-122/X,LAT-1742/Z)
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

# Low roofs behind the continuous street walls are open to the sky.
# Other samples isolate the taller returns across the main roof plates.
boxes={
    'judge':[[-206,1661,-195,1672],[-194,1651,-185,1664]],
    'rear':[[-168,1660,-162,1666],[-162,1736,-153,1742]],
    'broadway':[[-79,1701,-66,1707],[-43,1695,-28,1703],[-78,1657,-70,1665]],
    'garage':[[-91,1716,-81,1720],[-99,1764,-93,1768]],
    'stock':[[-126,1761,-119,1767]],
    'boston':[[-206,1745,-178,1749],[-195,1754,-191,1761],[-207,1753,-196,1764]],
    'newhouse':[[-204,1809,-178,1813],[-207,1794,-192,1804]],
    'felt':[[-215,1734,-211,1743]],
    'club':[[-150,1815,-138,1820]],
    'grand':[[-199,1815,-189,1827],[-200,1829,-193,1835]],
    'xmission':[[-64,1824,-58,1830]],
    'hotel':[[-49,1840,-44,1843]],
    'pig':[[-139,1825,-134,1840],[-147,1836,-141,1842]],
    'realty':[[-112,1791,-108,1801]],
}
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

    samples.extend(sample(box) for box in boxes.get(role,[]))
    if role=='boiler':
        # This flue has its own OSM point, separate from the low roof.
        # Neighbouring canopy and walls can contaminate a sample this small.
        fx,fz=nodes[12200462039]
        mask=((x-fx)**2+(z-fz)**2<=1.5**2)&(roof>0)
        assert mask.sum()>=4
        record['flue']=dict(node=12200462039,x=fx,z=fz,cells=int(mask.sum()),
            rise=round(float(np.median(roof[mask])-np.median(streetGround)),1))
    record.update(groundCells=len(streetGround),samples=samples)
    print(role,record['index'],[(s['rise'],s['cells']) for s in samples])
(root/'docs/blocks/exchange-heights.json').write_text('{\n  '+
        ',\n  '.join(compact(k)+':'+compact(v) for k,v in survey.items())+'\n}\n')
