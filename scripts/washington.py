# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "rasterio", "scipy", "shapely>=2", "pyproj", "laspy[lazrs]"]
# ///
"""Reconcile the Washington Square block with the atlas and sample USGS roof elevations."""
import json
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.request import Request, urlopen
import numpy as np
from pyproj import Transformer
from shapely import Polygon, Point, LineString, contains_xy, union_all
from shapely.ops import nearest_points
from geo import CACHE, download, X, Z, LON, LAT
from lidar_tile import lidar_tile

root=Path(__file__).resolve().parents[1]
out=root/'src/city/blocks'
city=json.loads((root/'public/geo/slc.json').read_text())
atlas=json.loads((root/'public/blocks/data.json').read_text())['central']
block=next(b for b in atlas['blocks'] if b['id']=='central-123-1991')
border=Polygon(block['ring'])
source=CACHE/'washington.osm'
if not source.exists():
    url='https://api.openstreetmap.org/api/0.6/map?bbox=-111.88824,40.75834,-111.88531,40.76085'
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

# A single envelope and 21 detailed OSM parts. The general bake omits
# four small conical turret caps and the narrow summit of the clock tower.
roles=['lantern','clock','main','entryNE','entryNW','entrySW','entrySE',
       'gableNE','gableNW','gableSW','capNE','capNW','capSW','gableSE','capSE',
       'north','wingNW','wingNE','wingSE','wingSW','south']
parent=33155164
outer=Polygon(ways[parent])
assert outer.is_valid
group=[]
survey={}
for way,role in enumerate(roles,1319415971):
    shape=Polygon(ways[way])
    i=None
    if not role.startswith('cap') and role!='lantern':
        i=min(parts,key=lambda j:shape.symmetric_difference(parts[j]).area)
        baked=parts.pop(i)
        assert shape.hausdorff_distance(baked)<.16,(role,i)
        group.append([','.join(str(round(v*10)) for v in baked.bounds),role])
    survey[role]=dict(index=i,way=way,polygon=shape)
assert not parts
def compact(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':'))
model=dict(name='Salt Lake City and County Building',way=parent,parts=group)
(out/'washington.json').write_text(json.dumps(dict(id=block['id'],buildings=[model]),indent=2)+'\n')
def tags(e):
    return {n.get('k'):n.get('v') for n in e.findall('tag')}
walks=[]
gardens=[]
lawns=[]
parking=[]
accessible=[]
for row in osm.findall('way'):
    key=int(row.get('id'))
    t=tags(row)
    pts=ways[key]
    if len(pts)<2 or not border.contains(LineString(pts).centroid):continue
    if t.get('highway')=='footway' and t.get('footway')!='crossing':
        # Central axes, perimeter sidewalks and the narrower garden walks.
        width=5.2 if key in [35919167,290431862,1234653092] else 3.6 if key in [148470831,148470833] else 2.6
        walks.append(dict(id=key,width=width,points=pts))
    if t.get('leisure')=='garden':gardens.append(pts)
    if t.get('landuse')=='grass':lawns.append(pts)
    if t.get('amenity')=='parking':
        parking.append(dict(id=key,points=pts,count=int(t['capacity']),reserved=int(t.get('capacity:disabled',0))))
drives=[ways[i] for i in [1234653094,1360454476,35919244]]
paths=union_all([LineString(row['points']) for row in walks]+[LineString(d) for d in drives])
# The baked driving lanes of 400 South extend beyond the mapped kerb.
# Shift trunks and posts to the verge. Preserve the original sample
# positions for lidar and record every adjustment in decimetres.
north_road=[(LineString([(x/10,z/10) for x,z in zip(line[::2],line[1::2])]),abs(r))
            for line,name,r in zip(city['roads'],city['roadNames'],city['roadRadii']) if name=='400 South']
def verge(x,z,record):
    a,b=round(10*x),round(10*z)
    south=b
    if z<1890:
        while any(line.distance(Point(a/10,south/10))<r+.68 for line,r in north_road):
            south+=1
            assert south-b<30
    if south!=b:record[f'{a},{south}']=[a,b]
    return [a,south]
treeSources={}
lampSources={}
fixtures=[]
trees=[]
lamps=[]
flags=[]
entries=[]
art=[]
types=dict(bench='bench',bicycle_parking='rack',waste_basket='bin',recycling='recycle')
for row in osm.findall('node'):
    key=int(row.get('id'))
    x,z=nodes[key]
    t=tags(row)
    point=Point(x,z)
    if not border.contains(point) or t.get('access')=='private':continue
    if t.get('natural')=='tree':trees.extend(verge(x,z,treeSources))
    if t.get('highway')=='street_lamp':
        lamps.extend([*verge(x,z,lampSources),0,-100 if z<1984 else 100])
    if t.get('man_made')=='flagpole':flags.append([x,z])
    if t.get('entrance'):entries.append([x,z])
    if t.get('parking_space')=='disabled':accessible.append([x,z])
    if t.get('tourism')=='artwork':art.append([x,z])
    kind=types.get(t.get('amenity'))
    if t.get('emergency')=='fire_hydrant':kind='hydrant'
    if t.get('vending')=='parking_tickets':kind='meter'
    if not kind:continue
    # Aim the seats toward the nearest paved path.
    _,near=nearest_points(point,paths)
    length=max(.01,near.distance(point))
    direction=[round((near.x-x)/length*100),round((near.y-z)/length*100)]
    item=dict(type=kind,id=key,x=x,z=z,dir=direction)
    if kind=='rack':item['capacity']=int(t.get('capacity',2))
    fixtures.append(item)
assert not any(border.contains(Point(x/10,z/10)) for x,z in zip(city['trees'][::2],city['trees'][1::2]))
# The city documents over 90 replacement pathway fixtures, but the point
# inventory only locates the street poles. Fit a plausible rhythm along
# the lawn edges without occupying walks, drives or already mapped sites.
paved=union_all([LineString(row['points']).buffer(row['width']/2+.45) for row in walks]+
                [LineString(line).buffer(4.3) for line in drives]+[outer.buffer(4)]+
                [Polygon(area['points']) for area in parking]+[Polygon(p) for p in gardens])
beds=Polygon(ways[148470817]).buffer(-2).difference(paved)
other=[(v['x'],v['z']) for v in fixtures]+flags+art+[(x/10,z/10) for x,z in zip(trees[::2],trees[1::2])]
other.extend([(x/10,z/10) for x,z in zip(lamps[::4],lamps[1::4])])
pathLights=[]
candidates=[]
for row in walks:
    line=LineString(row['points'])
    if line.length<17 or line.is_ring:continue
    for k,d in enumerate(np.arange(6.,line.length-1,7.5)):
        p=line.interpolate(d)
        a,b=line.interpolate(d-1),line.interpolate(d+1)
        for side in ((-1,1) if k%2 else (1,-1)):
            scale=side*(row['width']/2+1.15)/max(.01,a.distance(b))
            x=round(p.x-(b.y-a.y)*scale,2)
            z=round(p.y+(b.x-a.x)*scale,2)
            if not beds.contains(Point(x,z)) or any((x-u)**2+(z-v)**2<4 for u,v in other):continue
            candidates.append((x,z))
# Spread the inferred lights around the whole site before filling gaps.
while candidates and len(pathLights)<92:
    selected=max(candidates,key=lambda p:min(((p[0]-x)**2+(p[1]-z)**2 for x,z in pathLights),default=1))
    pathLights.append(selected)
    candidates=[(x,z) for x,z in candidates if (x-selected[0])**2+(z-selected[1])**2>9**2]
print(len(pathLights),'estimated path lights')
# The API may return nodes in a different order. Bind each monument to
# its wayfinding point and leave the unidentified flag furled.
artIds=[12372866408,12372906816,14169925801,14169925802]
flagIds=[11460062802,11460062803,11467554074]
assert set(map(tuple,art))=={nodes[i] for i in artIds}
assert set(map(tuple,flags))=={nodes[i] for i in flagIds}
art=[nodes[i] for i in artIds]
flags=[nodes[i] for i in flagIds]
street=dict(accessible=accessible,treeSources=treeSources,lampSources=lampSources,pathLights=sorted(pathLights),outline=ways[parent][:-1],park=ways[148470817],walks=walks,drives=drives,lawns=lawns,
    parking=parking,gardens=gardens,flags=flags,art=art,entries=entries,lamps=lamps,extraTrees=trees,fixtures=fixtures)
print('walks',len(walks),'gardens',len(gardens),'lawns',len(lawns),'trees',len(trees)//2,'lamps',len(lamps)//4,'fixtures',len(fixtures))
(out/'washington-street.json').write_text(compact(street).replace('},{','},\n{')+'\n')
# Sample in the projected grid. Use cell centres and clip to each individual footprint.
E,N=Transformer.from_crs(4326,6341,always_xy=True).transform(LON+123/X,LAT-1991/Z)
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


# The same open approach is the reference for all tiers. The 95th
# percentile describes the higher roof slope without chasing finials.
curb=(148,1984)
at=ground[((x-curb[0])**2+(z-curb[1])**2<=36)&(ground>0)]
assert at.size>12
for role,record in survey.items():
    shape=record.pop('polygon')
    mask=contains_xy(shape.buffer(-.1),x,z)&(roof>0)
    cells=int(mask.sum())
    assert cells>=3,(role,cells)
    levels=np.percentile(roof[mask],[50,95,100])-np.median(at)
    samples=[dict(cells=cells,rise=round(float(a),1),percentile=p) for a,p in zip(levels,(50,95,100))]
    record.update(curb=curb,groundCells=int(at.size),samples=samples)
    print(role,record['index'],cells,[v['rise'] for v in samples])
(root/'docs/blocks/washington-heights.json').write_text('{\n  '+
        ',\n  '.join(compact(k)+':'+compact(v) for k,v in survey.items())+'\n}\n')
