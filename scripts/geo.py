# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "rasterio", "scipy", "shapely>=2", "pyproj", "laspy[lazrs]"]
# ///
"""Bake the local map. See public/geo/README.md for sources and use."""
import collections
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys

import numpy as np
from PIL import Image
import rasterio
from scipy.ndimage import gaussian_filter, map_coordinates
from shapely.geometry import LineString, Polygon, box

CACHE = Path(os.environ.get("SLC_CACHE", ".local/geo"))
OUT = Path(__file__).resolve().parents[1] / "public" / "geo"
CACHE.mkdir(exist_ok=True, parents=True)
OUT.mkdir(exist_ok=True, parents=True)
LAT, LON = 40.77743235, -111.88821725
X, Z = 84417.566, 111049.61  # Local meters per degree
WEST, NORTH, EAST, SOUTH = -2304, -1792, 5376, 4352
BOUNDS = box(WEST, NORTH, EAST, SOUTH)
USGS = "https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation"
OSM = "https://overpass-api.de/api/interpreter"
QUERY = ('[out:json][timeout:60];(way[building](40.748,-111.915,40.794,-111.86);'
         'way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$"](40.748,-111.915,40.794,-111.86);'
         'way[leisure=park](40.748,-111.915,40.794,-111.86);way[natural=water](40.748,-111.915,40.794,-111.86);'
         'node[natural=tree](40.761,-111.901,40.786,-111.87););out geom;')


SOUTH_QUERY = '''[out:json][timeout:90][bbox:40.7379,-111.9157,40.749,-111.8608];(
way[building];way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$"];
way[leisure=park];way[natural=water];node[natural=tree](40.740,-111.88,40.752,-111.87);
way[railway=light_rail];node[railway~"^(station|stop|tram_stop)$"];
way[highway~"^(service|path|cycleway|footway)$"](40.740,-111.88,40.752,-111.87););out geom;'''
EAST_QUERY = '''[out:json][timeout:90][bbox:40.738,-111.8615,40.794,-111.824];(
way[building];way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$"];
way[leisure=park];way[natural=water];node[natural=tree](40.757,-111.854,40.773,-111.831);
way[railway=light_rail];node[railway~"^(station|stop|tram_stop)$"];
way[highway~"^(service)$"](40.757,-111.854,40.773,-111.831););out geom;'''


def download(path, url, *args):
    target = CACHE / path
    if not target.exists():
        print('Downloading', url, flush=True)
        tmp = target.with_suffix('.part')
        subprocess.run(['curl', '--fail', '--location', '--compressed', '--retry', '2',
                        '-A', 'slcgta.dev 1.0 (github.com/masonearl/slcgta)', url,
                        *args, '-o', str(tmp)], check=True)
        tmp.replace(target)
    return target


def terrain():
    # Dense 16 m sampling in town. Exponential spacing outside the drivable
    # rectangle preserves detail on the foothills and reaches the distant peaks.
    def axis(lo, hi, detail_start, detail_end):
        offsets = np.round(np.geomspace(80, 44080, 91)[1:] - 80)
        # Start at 16 m or wider to avoid a change in slope at the boundary.
        offsets = offsets + np.minimum(100, np.arange(1, 91) * 11)
        # Retain the west face and individual spurs of Mount Olympus even
        # from districts whose street rectangle ends kilometres away.
        outer = hi + offsets
        start = max(hi + 192, detail_start)
        if start < detail_end:
            outer = np.r_[outer[outer < start-16], np.arange(start, detail_end, 32),
                          outer[outer >= detail_end]]
        return np.r_[lo-offsets[::-1], np.arange(lo, hi+16, 16), outer]

    xs, zs = axis(WEST, EAST, 6528, 11648), axis(NORTH, SOUTH, 10048, 15168)
    x, z = np.meshgrid(xs, zs)
    lon, lat = LON + x/X, LAT - z/Z
    y = np.full_like(x, np.nan)
    for key, tile, res in [('dem', 'n41w112', 13), ('west', 'n41w113', 1),
                           ('north', 'n42w112', 1), ('nw', 'n42w113', 1)]:
        path = download(key+'.tif', f"{USGS}/{res}/TIFF/current/{tile}/USGS_{res}_{tile}.tif")
        with rasterio.open(path) as ds:
            col, row = (~ds.transform) * (lon, lat)
            ok = (col > 1) & (col < ds.width-1) & (row > 1) & (row < ds.height-1) & np.isnan(y)
            y[ok] = map_coordinates(ds.read(1), [row[ok]-.5, col[ok]-.5], order=1)

    assert np.isfinite(y).all() and y.min() > 900 and y.max() < 5000
    # Smooth lidar artifacts on the driving surface. Flatten the plaza and
    # its lawn so the detailed campus and the DEM have one continuous grade.
    with rasterio.open(CACHE/'dem.tif') as ds:
        col,row=(~ds.transform)*(LON,LAT)
        data=ds.read(1,window=rasterio.windows.Window(int(col)-1,int(row)-1,3,3))
        ref=map_coordinates(data,[[row%1+.5],[col%1+.5]],order=1)[0]
    y -= ref
    city = (x >= WEST) & (x <= EAST) & (z >= NORTH) & (z <= SOUTH)
    y[city] = gaussian_filter(y, 1.05)[city]
    dist = np.hypot(x, np.maximum(z, 0)) - 177
    dist = np.maximum(dist, -z - 192)
    weight = np.clip(dist / 118, 0, 1)
    y *= weight * weight * (3 - 2*weight)
    print("Grid", y.shape, "min/max", np.min(y), np.max(y), "origin", ref)
    with (OUT/'terrain.bin').open("wb") as f:
        np.array([len(xs),len(zs)], dtype='<u2').tofile(f)
        xs.astype('<f4').tofile(f)
        zs.astype('<f4').tofile(f)
        (y * 10).round().astype('<i2').tofile(f)


def valley():
    # Secondary USDA NAIP coverage fades into hillshade at the distant horizon.
    radius=24576
    bbox=f'{LON-radius/X},{LAT-radius/Z},{LON+radius/X},{LAT+radius/Z}'
    base='https://apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer'
    url=(base+f'/exportImage?bbox={bbox}&bboxSR=4326&imageSR=4326&size=2048,2048'
         '&adjustAspectRatio=false&format=jpg&compressionQuality=82&bandIds=0,1,2'
         '&interpolation=RSP_BilinearInterpolation&f=image')
    src=download('valley2048.jpg',url)
    assert Image.open(src).size == (2048,2048)
    (OUT/'valley.jpg').write_bytes(src.read_bytes())


def ranges():
    # Bake a lightweight hillshade and land-cover tint from slope, roughness,
    # elevation and aspect. UV coverage is 73.7 km square at 32 m per texel.
    axis = np.arange(-36848,36864,32,dtype=np.float32)
    lon,lat = LON+axis.astype('f8')/X,LAT-axis.astype('f8')/Z
    dem = np.zeros((len(axis),len(axis)),np.float32)
    for key in ['dem','west','north','nw']:
        with rasterio.open(CACHE/(key+'.tif')) as ds:
            col,row=(~ds.transform)*(lon,lat)
            ix=np.flatnonzero((col>1)&(col<ds.width-1))
            iz=np.flatnonzero((row>1)&(row<ds.height-1))
            sample=np.array(np.meshgrid(row[iz]-.5,col[ix]-.5,indexing='ij'))
            dem[np.ix_(iz,ix)]=map_coordinates(ds.read(1),sample,order=1)
    assert 900<dem.min() and dem.max()<5000
    z,x=np.gradient(dem,32)
    slope=np.hypot(z,x)
    up=1./np.sqrt(1.+x*x+z*z)
    light=np.clip((x*.74-z*.72+1.)*up,.06,1.4)
    cavity=np.clip((dem-gaussian_filter(dem,5))*.018,-.3,.17)
    rng=np.random.default_rng(466)
    jitter=rng.normal(0,.1,dem.shape).astype('f4')
    richness=np.clip(.18+.18*z+.3*slope+.5*jitter+(dem-1480)/1500,0.,1.)
    color=np.empty((*dem.shape,3),np.float32)
    for i,(dry,green) in enumerate([(164,55),(146,89),(109,57)]):
        color[:,:,i]=dry + (green-dry)*richness
    def tint(blend,rgb):
        nonlocal color
        t=np.clip(blend,0,1)[:,:,None]
        color=color*(1-t)+np.array(rgb,np.float32)*t
    tint((slope-.4+jitter)*3.,(133,124,115))
    tint((dem-2740+z*200+jitter*460)/210,(236,242,248))
    tint((1284-dem)/2,(93,119,119))
    color*=np.clip(.58+.42*light+cavity+.39*jitter,.27,1.25)[:,:,None]
    Image.fromarray(np.clip(color,0,255).astype('uint8')).save(OUT/'ranges.webp',quality=87,method=5)


def project(p):
    return (round((p['lon']-LON)*X, 1), round((LAT-p['lat'])*Z, 1))


def points(shape):
    return [(x, z) for x, z in shape.coords]


def number(value):
    s = str(value or '')
    matches = re.match(r'([0-9]+(?:\.[0-9]+)?)', s)
    if not matches:
        return 0
    return float(matches[1]) * (0.3048 if 'ft' in s or "'" in s else 1)


def districts():
    # Overlapping requests preserve complete ways across the seams. Keep one
    # copy per OSM id and distinguish nodes from ways with the same number.
    merged = {}
    for name,query in [('data',QUERY),('south',SOUTH_QUERY),('east',EAST_QUERY)]:
        part = json.loads(download(name+'.json',OSM,'--data-urlencode','data='+query).read_text())
        if 'remark' in part or not part['elements']:
            raise ValueError('Incomplete data for '+name)
        for obj in part['elements']:
            merged[obj['type'],obj['id']]=obj
    return dict(osm3s=part['osm3s'],elements=list(merged.values()))


def features(data=None):
    data = data or districts()
    print('OSM', data['osm3s']['timestamp_osm_base'])
    roads, buildings, trees = [], [], []
    # A shared OSM node can be a junction in the middle of a straight way.
    # Simplify the bends between junctions without dropping traffic connections.
    incidence = collections.Counter(n for way in data['elements']
                                    if 'highway' in way['tags'] for n in way['nodes'])
    for obj in data['elements']:
        t = obj['tags']
        if obj['type'] == 'node':
            if t.get('natural') == 'tree':
                trees.append(project(obj))
            continue
        pts = [project(p) for p in obj.get('geometry', [])]
        if len(pts) < 2:
            continue
        if t.get('building') and len(pts) > 3 and pts[0] == pts[-1]:
            building = t['building']
            if building in ('roof', 'carport', 'bridge', 'shed', 'pavilion'):
                continue
            shape = Polygon(pts)
            if not shape.is_valid:
                shape = shape.buffer(0)
            if shape.geom_type != 'Polygon' or shape.area < 24 or not BOUNDS.contains(shape.centroid):
                continue
            if shape.contains(box(-1, -1, 1, 1)) or t.get('name') == 'Church Office Building':
                continue  # The bespoke Capitol model replaces this building.
            # These are elevated mall connectors or tram shelters. Keep the
            # public footpaths clear beneath the skybridge and canopy.
            if obj['id'] in (425356648,425356649,1433958840,1027556069,1382419016,1382419015):
                continue
            # Approximate the walk-through ground level of the food court.
            if obj['id'] in (1281061865,1281061866):
                split=shape.difference(box(-109,972,-19,987.5))
                for piece in getattr(split,'geoms',[split]):
                    if piece.area>12:
                        buildings.append([10.5,2,4,points(piece.exterior)[:-1]])
                continue
            center = shape.centroid
            shape = shape.simplify(.18 if abs(center.x)<520 and 900<center.y<1150 else (.38 if center.x**2+center.y**2 < 600**2 else .88))
            shape = shape.exterior
            h, levels = number(t.get('height')), number(t.get('building:levels'))
            if building in ('house','terrace','semidetached_house','detached','residential') or (
                    building == 'yes' and Polygon(shape).area < 280):
                kind = 0
            elif building in ('garage', 'garages', 'service'):
                kind = 1
            elif building in ('government', 'church', 'cathedral', 'public', 'religious'):
                kind = 2
            elif h > 45 or levels > 10:
                kind = 3
            else:
                kind = 4
            buildings.append([round(h, 1), int(levels), kind, points(shape)[:-1]])
        elif t.get('highway') and t.get('tunnel') != 'yes':
            if t['highway'] in ('footway', 'path', 'cycleway'):
                continue
            if t['highway']=='service' and (not t.get('name') or t.get('access')=='private'):
                continue
            cuts = [i for i,node in enumerate(obj['nodes']) if incidence[node]>1]
            cuts = sorted(set([0,*cuts,len(pts)-1]))
            simplified = [pts[0]]
            for start,end in zip(cuts,cuts[1:]):
                segment = LineString(pts[start:end+1]).simplify(.5)
                simplified.extend(points(segment)[1:])
            shape = LineString(simplified).intersection(BOUNDS)
            pieces = shape.geoms if hasattr(shape, 'geoms') else [shape]
            for line in pieces:
                if line.length < 0.3:
                    continue
                oneway = t.get('oneway') in ('yes', '-1') or t.get('junction') == 'roundabout'
                local = t['highway'] in ('residential', 'unclassified', 'living_street')
                lanes = number(t.get('lanes')) or (1 if oneway else 2)
                radius = min(14, 1.68*lanes + (1.12 if oneway else 1.9))
                if local:
                    radius = 3.0 if oneway else 4.6
                if t.get('junction') == 'roundabout':
                    radius = 4.1
                coords = points(line)
                if t.get('oneway') == '-1':
                    coords.reverse()
                roads.append((coords, radius, not local and not oneway, t.get('name',''), oneway))
    return data['osm3s']['timestamp_osm_base'], roads, buildings, trees


def roads_sdf(roads):
    # A continuous distance field in metres. The shader reconstructs curbs,
    # paint and asphalt on the exact terrain, eliminating depth fighting.
    scale = 1.5
    rows, cols = math.ceil((SOUTH-NORTH)/scale), int((EAST-WEST)/scale)
    widths = collections.defaultdict(list)
    for pts, radius, center, _, _ in roads:
        widths[pts[0]].append(radius)
        widths[pts[-1]].append(radius)
        for p in pts[1:-1]:
            widths[p].extend([radius, radius])
    junctions = {p:max(r)+1.8 for p,r in widths.items() if len(r) >= 3}
    raster = np.zeros((rows,cols,3), np.uint8)
    raster[:,:,1:] = 255
    def region(a,b,c,d,margin):
        lo = max(0, int((min(a,c)-WEST-margin)/scale))
        hi = min(cols, 1+int((max(a,c)-WEST+margin)/scale))
        top = max(0, int((min(b,d)-NORTH-margin)/scale))
        bottom = min(rows, 1+int((max(b,d)-NORTH+margin)/scale))
        x = WEST + (np.arange(lo,hi)[None,:]+.5) * scale
        z = NORTH + (np.arange(top,bottom)[:,None]+.5) * (SOUTH-NORTH)/rows
        return x, z, raster[top:bottom,lo:hi]
    for pts,radius,center,_,_ in roads:
        for (a,b),(c,d) in zip(pts,pts[1:]):
            dx, dz = c-a,d-b
            length = math.hypot(dx, dz)
            if length < .02:
                continue
            x,z,out = region(a,b,c,d,radius+8)
            t = np.clip(((x-a)*dx + (z-b)*dz)/(length*length), 0, 1)
            dist = np.hypot((x-a)-t*dx, (z-b)-t*dz)
            coverage = np.clip(128+(radius-dist)*16, 0, 255).round().astype('uint8')
            dominant = coverage > out[:,:,0]
            out[:,:,0][dominant] = coverage[dominant]
            if center:
                side = ((z-b)*dx - (x-a)*dz) * np.sign(dx if abs(dx)>abs(dz) else dz)
                offset = np.sign(side) * dist
                out[:,:,1][dominant] = np.clip(128+16*offset, 0, 255).round().astype('uint8')[dominant]
            else:
                out[:,:,1][dominant] = 255
    for (a,b),r in junctions.items():
        x,z,out = region(a,b,a,b,r+8)
        setback = np.clip(128+(np.hypot(x-a,z-b)-r)*16, 0, 255)
        out[:,:,2] = np.minimum(out[:,:,2],setback.round().astype('uint8'))
    Image.fromarray(raster).save(OUT/'streets.png',compress_level=9)


def landmarks(buildings):
    import xml.etree.ElementTree as ET
    from shapely.ops import polygonize
    url = 'https://api.openstreetmap.org/api/0.6/map?bbox=-111.8938,40.7694,-111.8883,40.7716'
    root = ET.parse(download('temple.osm', url))
    nodes = {n.attrib['id']: project(dict(lon=float(n.attrib['lon']), lat=float(n.attrib['lat'])))
             for n in root.findall('node')}
    ways = {w.attrib['id']: w for w in root.findall('way')}

    def coords(way):
        return [nodes[r.attrib['ref']] for r in way.findall('nd')]

    # Distinguish the 19 m podium from the tower on the Church Office Building.
    for key in ('1041554426', '1434285907', '1434285908', '1434285909'):
        way = ways[key]
        tags = {x.attrib['k']: x.attrib['v'] for x in way.findall('tag')}
        buildings.append([float(tags['height']), int(tags['building:levels']), 2, coords(way)[:-1]])

    # The main Salt Lake Temple building is a relation with a multi-way exterior.
    temple = root.find("relation[@id='15568838']")
    pieces = [LineString(coords(ways[m.attrib['ref']])) for m in temple.findall('member')]
    shell = max(polygonize(pieces), key=lambda g:g.area)
    buildings.append([32,6,2,points(shell.exterior)[:-1]])


def downtown(buildings):
    import xml.etree.ElementTree as ET
    from shapely import STRtree, union_all
    from shapely.ops import polygonize
    nodes,ways,relations,shops={},{},{},{}
    def tags(n):
        return {t.attrib['k']:t.attrib['v'] for t in n.findall('tag')}
    for i in range(4):
        lo=748+i*8
        url=f'https://api.openstreetmap.org/api/0.6/map?bbox=-111.900,40.{lo},-111.877,40.{lo+8}'
        root=ET.parse(download(f'center{i}.osm',url))
        for n in root.findall('node'):
            x,z=project(dict(lon=float(n.attrib['lon']),lat=float(n.attrib['lat'])))
            nodes[n.attrib['id']]=(x,z)
            if -470<x<-13 and 909<z<1121:
                t=tags(n)
                if t.get('name') and (t.get('shop') or t.get('amenity') in
                      ('restaurant','cafe','fast_food','ice_cream','bar','pub','food_court')):
                    shops[n.attrib['id']]=[t['name'],x,z,int(number(t.get('level')))]
        for w in root.findall('way'):
            ways[w.attrib['id']]=([nodes[p.attrib['ref']] for p in w.findall('nd')],tags(w))
        for rel in root.findall('relation'):
            relations[rel.attrib['id']]=([m.attrib['ref'] for m in rel.findall('member')
                if m.attrib['type']=='way' and m.attrib['role']=='outer'],tags(rel))

    # Round-trip OSM relations omitted by the lightweight way-only city query.
    for key,(members,t) in relations.items():
        if key=='15568838' or t.get('building','demolished') in ('demolished','roof','no'):
            continue
        if not members or any(i not in ways for i in members):
            continue
        for shell in polygonize([LineString(ways[i][0]) for i in members]):
            if shell.area<24 or not BOUNDS.contains(shell.centroid):
                continue
            level=int(number(t.get('building:levels')))
            buildings.append([number(t.get('height')),level,4,points(shell.exterior)[:-1]])

    # Match parts to the parent with the greatest overlap. Keep an incomplete
    # shell as a podium if OSM contains the tower but lacks a lower section.
    outlines=[Polygon(b[3]).buffer(0) for b in buildings]
    index=STRtree(outlines)
    groups=collections.defaultdict(list)
    for key,(coords,t) in ways.items():
        if 'building:part' not in t or len(coords)<4 or coords[0]!=coords[-1]:
            continue
        if key in ('1041554426','1434285907','1434285908','1434285909'):
            continue
        geom=Polygon(coords).buffer(0)
        if geom.geom_type!='Polygon' or geom.area<14 or not BOUNDS.contains(geom.centroid):
            continue
        if abs(geom.centroid.x)<72 and abs(geom.centroid.y)<48:
            continue
        h=number(t.get('height'))
        levels=int(number(t.get('building:levels')))
        if not levels and not h:
            continue
        hits=index.query(geom,predicate='intersects')
        if not len(hits):
            continue
        parent=max(hits,key=lambda n:geom.intersection(outlines[n]).area)
        if outlines[parent].intersection(geom).area<.68*geom.area:
            continue
        if h<2 and levels==0:
            continue
        kind=3 if t.get('building:material')=='glass' or h>=48 or levels>=12 else 4
        color=t.get('building:colour','')
        if not re.fullmatch('#[0-9a-fA-F]{6}',color):
            color=''
        groups[parent].append((geom,[h,levels,kind,points(geom.exterior)[:-1]],color,
                               number(t.get('min_height')) or 3.4*number(t.get('building:min_level'))))
    result=[]
    material={}
    bases={}
    parts=[]
    for i,b in enumerate(buildings):
        if i not in groups:
            result.append(b)
            continue
        subset=groups[i]
        coverage=union_all([p[0] for p in subset]).intersection(outlines[i]).area/outlines[i].area
        if coverage<.79:
            if max(p[1][0] or p[1][1]*3.6 for p in subset)>(b[0] or b[1]*3.6)*.77:
                b=[0,min(4,b[1] or 2),4,b[3]]
            result.append(b)
        for geom,part,color,base in subset:
            j=len(result)
            if color:
                material[j]=color
            if base>0 and base<(part[0] or part[1]*3.5)-2:
                bases[j]=round(base,1)
            parts.append(j)
            result.append(part)
    buildings[:]=result
    print('Building parts',len(parts),'in',len(groups),'structures','shops',len(shops))
    return dict(buildingParts=parts,wallColors=material,partBases=bases,shops=list(shops.values()))


def street_furniture(roads,trees,buildings):
    from rasterio.features import rasterize
    from rasterio.transform import from_bounds
    from scipy.spatial import cKDTree
    # OSM trees are denser in the CBD. Fill gaps along long roads, screening
    # against the curb and building footprints so the paths are usable.
    shape = (SOUTH-NORTH, EAST-WEST)
    transform = from_bounds(WEST,SOUTH,EAST,NORTH,*shape[::-1])
    walls = rasterize(((Polygon(pts).buffer(1.4),1) for _,_,_,pts in buildings),
                      out_shape=shape, transform=transform, dtype='uint8')
    streets = np.asarray(Image.open(OUT/'streets.png'))
    known = cKDTree(trees or [(1e6,1e6)])
    rng = np.random.default_rng(423)
    generated, lamps = [], []
    occupied = set()

    def free(x,z,clearance):
        i = int((x-WEST)*streets.shape[1]/shape[1])
        j = int((z-NORTH)*streets.shape[0]/shape[0])
        if not (0<=i<streets.shape[1] and 0<=j<streets.shape[0]):
            return False
        if streets[j,i,0] > 128 - clearance*16:
            return False
        if -190 < x < 156 and -175 < z < 159:
            return False
        if walls[int(z-NORTH),int(x-WEST)]:
            return False
        return True

    for pts,radius,center,_,oneway in roads:
        if oneway and radius<4:
            continue
        way=LineString(pts)
        if way.length<14:
            continue
        for sign in [1,-1]:
            distance=10+rng.uniform(0,8)
            while distance<way.length-5:
                p, q = way.interpolate(distance), way.interpolate(distance+1)
                dx, dz = (q.y-p.y)*sign, (p.x-q.x)*sign
                offset = radius+rng.uniform(3,5.8)
                x,z = p.x+offset*dx, p.y+offset*dz
                key = (round(x/8),round(z/8))
                if key not in occupied and free(x,z,2.4) and known.query((x,z))[0]>10:
                    generated.append((x,z))
                    occupied.add(key)
                distance+=rng.uniform(15,26)
            if center:
                for distance in np.arange(14,way.length-8,48):
                    p,q = way.interpolate(distance),way.interpolate(distance+1)
                    dx,dz = (q.y-p.y)*sign, (p.x-q.x)*sign
                    x,z = p.x+(radius+.82)*dx, p.y+(radius+.82)*dz
                    if free(x,z,.4):
                        lamps.append((x,z,-dx,-dz))
    print("Inferred street trees",len(generated),"lamp posts",len(lamps))
    return generated,lamps


def contact_shadows(buildings,trees):
    # Soft contact shadows on the ground, including trees and buildings
    # beyond the player's moving shadow camera. Coordinates match streets.png.
    from rasterio.features import rasterize
    from rasterio.transform import from_bounds
    shape=((SOUTH-NORTH)//2,(EAST-WEST)//2)
    tr=from_bounds(WEST,SOUTH,EAST,NORTH,*shape[::-1])
    walls=rasterize(((Polygon(pts),1.) for _,_,_,pts in buildings),
                    out_shape=shape,transform=tr,dtype='float32')
    canopies=np.zeros_like(walls)
    for x,z in trees:
        if -172<x<157 and -170<z<165:
            continue
        col,row=int((x-WEST)/2),int((z-NORTH)/2)
        if 0<=col<shape[1] and 0<=row<shape[0]:
            canopies[row,col]=1
    dark=.66*gaussian_filter(walls,.93)+.47*gaussian_filter(walls,3.45)+5.*gaussian_filter(canopies,1.55)
    pixels=np.clip((1.-dark)*255,70,255).round().astype('uint8')
    Image.fromarray(pixels).save(OUT/'shadows.webp',quality=69,method=4)


def lidar(buildings):
    import laspy
    from pyproj import Transformer
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    from scipy.ndimage import distance_transform_edt

    # Six USGS 1-km UTM 12N tiles covering the core of Capitol Hill and
    # the transition down State Street. Reduce first returns to one-metre cells.
    url = ('https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/'
           'UT_2023SaltLakeCo_C24/UT_2023_SaltLakeCo_1_C24/LAZ/USGS_LPC_UT_2023SaltLakeCo_C24_12TVL')
    surface = np.zeros((3000,2000), np.float32)
    terrain = np.zeros_like(surface)
    for e in (24,25):
        for n in (13,14,15):
            tile = f'{e}{n}'
            reduced = CACHE / (tile+'.npz')
            if not reduced.exists():
                src=download(tile+'.laz',url+tile+'.laz')
                print("Reducing point cloud",tile,flush=True)
                roof=np.zeros(1000000, np.float32)
                ground=np.zeros_like(roof)
                with laspy.open(src) as las:
                    assert np.allclose(las.header.scales,.01) and not np.any(las.header.offsets)
                    for chunk in las.chunk_iterator(1000000):
                        ix=chunk.X//100-(400+e)*1000
                        iy=(4500+n+1)*1000-1-chunk.Y//100
                        cell=ix+iy*1000
                        ok=(ix>=0)&(ix<1000)&(iy>=0)&(iy<1000)
                        top=ok & (chunk.return_number==1) & (chunk.classification<7)
                        bare=ok & (chunk.classification==2)
                        np.maximum.at(roof,cell[top],chunk.Z[top])
                        np.maximum.at(ground,cell[bare],chunk.Z[bare])
                np.savez(reduced,roof=roof.reshape(1000,1000)*.01,ground=ground.reshape(1000,1000)*.01)
            with np.load(reduced) as f:
                coords = np.s_[(15-n)*1000:(16-n)*1000,(e-24)*1000:(e-23)*1000]
                surface[coords],terrain[coords]=f['roof'],f['ground']
    # Estimate foundation elevations inside a building from the nearest ground return.
    assert np.mean(terrain>0)>.05
    nearest=distance_transform_edt(terrain==0,return_distances=False,return_indices=True)
    heights=surface-terrain[tuple(nearest)]
    tf=Transformer.from_crs(4326,6341,always_xy=True)
    polygons=[]
    for k,(h,levels,kind,pts) in enumerate(buildings,1):
        if h or abs(pts[0][0])>1150 or not -1650<pts[0][1]<1550:
            continue
        east,north=tf.transform(*zip(*[(LON+x/X,LAT-z/Z) for x,z in pts]))
        polygon=Polygon(zip(east,north)).buffer(-.9)
        if not polygon.is_empty:
            polygons.append((polygon,k))
    mask=rasterize(polygons,out_shape=heights.shape,transform=from_origin(424000,4516000,1,1),dtype='uint16')
    use=(mask>0)&(heights>1.8)&(heights<165)
    labels,samples=mask[use],heights[use]
    seq=labels.argsort()
    labels,samples=labels[seq],samples[seq]
    fitted=[]
    for start,end in zip(np.r_[0,np.where(np.diff(labels))[0]+1],
                         np.r_[np.where(np.diff(labels))[0]+1,len(labels)]):
        if end-start<12:
            continue
        b=buildings[labels[start]-1]
        estimate=np.percentile(samples[start:end],58)
        if b[1] and not 2.1*b[1]<estimate<6.5*b[1]+2.5:
            continue
        if b[2] in (0,1) and estimate>15:
            continue
        b[0]=round(float(estimate),1)
        fitted.append(int(labels[start])-1)
    print("Building height estimates from USGS",len(fitted))
    return fitted


def save(stamp,roads,buildings,trees,generated,lamps,lidar_buildings,extras):
    def dm(n):
        return round(n*10)
    def flat(pts):
        return [dm(v) for p in pts for v in p]
    result = dict(timestamp=stamp,**extras,
                  buildings=[[dm(h),levels,kind,*flat(pts)] for h,levels,kind,pts in buildings],
                  trees=flat(trees),
                  streetTrees=flat(generated),
                  lamps=[v for x,z,dx,dz in lamps for v in (dm(x),dm(z),round(dx*100),round(dz*100))],
                  lidarHeightCount=len(lidar_buildings),
                  lidarBuildings=lidar_buildings,
                  roadNames=[name for _,_,_,name,_ in roads],
                  roadRadii=[round(-r if oneway else r,2) for _,r,_,_,oneway in roads],
                  roads=[flat(pts) for pts,radius,center,_,_ in roads])
    (OUT/'slc.json').write_text(json.dumps(result, separators=(',',':'))+'\n')
    print("Buildings",len(buildings),"trees",len(trees),"road segments",len(roads))


if __name__ == '__main__':
    if 'map' not in sys.argv:
        terrain()
        ranges()
        valley()
    if 'terrain' not in sys.argv:
        stamp, roads, buildings, trees = features()
        landmarks(buildings)
        extras=downtown(buildings)
        roads_sdf(roads)
        generated,lamps=street_furniture(roads,trees,buildings)
        contact_shadows(buildings,trees+generated)
        fitted=[] if '--no-lidar' in sys.argv else lidar(buildings)
        save(stamp,roads,buildings,trees,generated,lamps,fitted,extras)
