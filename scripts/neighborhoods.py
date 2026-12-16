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

regions = {'sugar': (1280,4352), 'millcreek': (1536,7168), 'holladay': (3200,10240)}
base = geo.OUT
for name,(x,z) in regions.items():
    if len(sys.argv)>1 and name not in sys.argv[1:]:
        continue
    geo.WEST,geo.NORTH,geo.EAST,geo.SOUTH = x,z,x+3200,z+2560
    geo.BOUNDS=geo.box(x,z,x+3200,z+2560)
    out = geo.OUT = base/name
    out.mkdir(exist_ok=True)
    print('Baking',name,flush=True)
    south,west,north,east=(geo.LAT-(z+2560)/geo.Z,geo.LON+x/geo.X,geo.LAT-z/geo.Z,geo.LON+(x+3200)/geo.X)
    bounds=','.join(f'{v:.7f}' for v in (south,west,north,east))
    query=geo.SOUTH_QUERY.split('node[natural=tree]')[0].replace('40.7379,-111.9157,40.749,-111.8608',bounds)+'node[natural=tree];);out geom;'
    raw=json.loads(geo.download(name+'.json',geo.OSM,'--data-urlencode','data='+query).read_text())
    stamp,roads,buildings,trees=geo.features(raw)
    geo.terrain()
    geo.roads_sdf(roads)
    generated,lamps=geo.street_furniture(roads,trees,buildings)
    geo.contact_shadows(buildings,trees+generated)
    geo.save(stamp,roads,buildings,trees,generated,lamps,[],dict(shops=[]))
    bbox=','.join(f'{v:.8f}' for v in (west,south,east,north))
    url=('https://apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer/exportImage?'
         f'bbox={bbox}&bboxSR=4326&imageSR=4326&size=2400,1920&adjustAspectRatio=false&format=jpg'
         '&compressionQuality=83&bandIds=0,1,2&interpolation=RSP_BilinearInterpolation&f=image')
    src=geo.download(name+'.jpg',url)
    subprocess.run(['cwebp','-quiet','-q','80',str(src),'-o',str(out/'ortho.webp')],check=True)
