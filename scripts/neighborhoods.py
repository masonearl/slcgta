# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "rasterio", "scipy", "shapely>=2"]
# ///
"""Bake separately loaded valley neighborhoods in the same metric projection."""
import json
import subprocess
import sys
from pathlib import Path
import geo

from districts import districts
base = geo.OUT
for name,(x,z,width,height,key) in districts.items():
    if len(sys.argv)>1 and name not in sys.argv[1:]:
        continue
    geo.WEST,geo.NORTH,geo.EAST,geo.SOUTH = x,z,x+width,z+height
    geo.BOUNDS=geo.box(x,z,x+width,z+height)
    out = geo.OUT = base/name
    out.mkdir(exist_ok=True)
    print('Baking',name,flush=True)
    south,west,north,east=(geo.LAT-(z+height)/geo.Z,geo.LON+x/geo.X,geo.LAT-z/geo.Z,geo.LON+(x+width)/geo.X)
    bounds=','.join(f'{v:.7f}' for v in (south,west,north,east))
    query=geo.SOUTH_QUERY.split('node[natural=tree]')[0].replace('40.7379,-111.9157,40.749,-111.8608',bounds)+'node[natural=tree];);out geom;'
    raw=json.loads(geo.download(key+'.json',geo.OSM,'--data-urlencode','data='+query).read_text())
    if raw.get('remark') or not raw.get('elements'):
        raise ValueError('Incomplete district data')
    if name == 'holladay':
        # Public one-way parking loop. Preserve its two junctions when
        # simplifying Wasatch Boulevard and leave other driveways excluded.
        import xml.etree.ElementTree as ET
        src = geo.download('olympus.osm', 'https://api.openstreetmap.org/api/0.6/map?bbox=-111.8070,40.6515,-111.8050,40.6537')
        osm = ET.parse(src)
        way = osm.find(".//way[@id='867872699']")
        points = {int(n.get('id')): dict(lat=float(n.get('lat')), lon=float(n.get('lon'))) for n in osm.findall('node')}
        ids = [int(n.get('ref')) for n in way.findall('nd')]
        tags = {t.get('k'):t.get('v') for t in way.findall('tag')}
        assert tags.get('service') == 'parking_aisle' and tags.get('oneway') == 'yes'
        tags['name'] = 'Mount Olympus Trailhead'
        raw['elements'].append(dict(type='way', id=867872699, nodes=ids, tags=tags, geometry=[points[n] for n in ids]))
    stamp,roads,buildings,trees=geo.features(raw)
    geo.terrain()
    geo.roads_sdf(roads)
    generated,lamps=geo.street_furniture(roads,trees,buildings)
    geo.contact_shadows(buildings,trees+generated)
    geo.save(stamp,roads,buildings,trees,generated,lamps,[],dict(shops=[]))
    bbox=','.join(f'{v:.8f}' for v in (west,south,east,north))
    size=f'{width*3//4},{height*3//4}'
    url=('https://apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer/exportImage?'
         f'bbox={bbox}&bboxSR=4326&imageSR=4326&size={size}&adjustAspectRatio=false&format=jpg'
         '&compressionQuality=83&bandIds=0,1,2&interpolation=RSP_BilinearInterpolation&f=image')
    src=geo.download(key+'.jpg',url)
    subprocess.run(['cwebp','-quiet','-q','80',str(src),'-o',str(out/'ortho.webp')],check=True)
    if name == 'holladay':
        # A separate two-metre mosaic keeps the cliffs legible beyond the
        # last street without loading this texture on downtown visits.
        bounds = [geo.LON+7168/geo.X, geo.LAT-15360/geo.Z, geo.LON+11264/geo.X, geo.LAT-11264/geo.Z]
        summit=','.join(f'{v:.8f}' for v in bounds)
        cliff=geo.download('olympus-face.jpg',url.replace(bbox,summit).replace('size='+size,'size=2048,2048'))
        subprocess.run(['cwebp','-quiet','-q','83',str(cliff),'-o',str(out/'olympus.webp')],check=True)
