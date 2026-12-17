# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy", "pyproj", "shapely>=2"]
# ///
"""Estimate street tree sizes on reviewed blocks from the geo.py lidar cache."""
import json
import os
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt
from pyproj import Transformer
from shapely import Polygon,contains_xy,union_all,Point

base=Path(__file__).resolve().parents[1]
cache=Path(os.environ.get('SLC_CACHE','.local/geo'))
data=json.loads((base/'public/geo/slc.json').read_text())
index=json.loads((base/'public/blocks/data.json').read_text())
transform=Transformer.from_crs(4326,6341,always_xy=True)
def project(x,z):
    return transform.transform(-111.88821725+x/84417.566,40.77743235-z/111049.61)
def footprint(i):
    pts=data['buildings'][i][3:]
    return Polygon([project(x*.1,z*.1) for x,z in zip(pts[::2],pts[1::2])]).buffer(1.1)
tiles={}
for block_id,filename in [('central-123-1016','canopy.json'),('central--122-1018','city-creek-trees.json'),
                          ('central-123-1262','bennett-trees.json'),
                          ('central--123-1260','regent-trees.json'),
                          ('central-123-1498','edison-trees.json'),
                          ('central--122-1497','gallivan-trees.json'),
                          ('central-123-1742','city-centre-trees.json'),
                          ('central--122-1742','exchange-trees.json'),
                          ('central-123-1991','washington-trees.json')]:
    block=next(b for b in index['central']['blocks'] if b['id']==block_id)
    border=Polygon(block['ring'])
    walls=union_all([footprint(i) for i in block['buildings']])
    canopy={}
    trees=data['trees']
    sources={}
    if block_id in ('central-123-1742','central--122-1742','central-123-1991'):
        street=json.loads((base/'src/city/blocks'/filename.replace('-trees','-street')).read_text())
        trees=trees+street['extraTrees']
        sources=street.get('treeSources',{})
    count=0
    for x,z in zip(trees[::2],trees[1::2]):
        if not border.contains(Point(x/10,z/10)):continue
        count+=1
        u,v=sources.get(f'{x},{z}',(x,z))
        east,north=project(u/10,v/10)
        te,tn=int(east//1000),int(north//1000)
        key=f'{te-400}{tn-4500}'
        if key not in tiles:
            surface=np.load(cache/(key+'.npz'))
            ground=surface['ground']
            nearest=distance_transform_edt(ground==0,return_distances=False,return_indices=True)
            tiles[key]=surface['roof']-ground[tuple(nearest)]
        a,b=np.meshgrid(np.arange(-3,4),np.arange(-3,4))
        px,py=int(east)+a,int(north)+b
        valid=(a*a+b*b<=8)&~contains_xy(walls,px+.5,py+.5)&(px//1000==te)&(py//1000==tn)
        heights=tiles[key][999-py[valid]%1000,px[valid]%1000]
        candidates=heights[(heights>1.8)&(heights<20)]
        if len(candidates)>=4:
            canopy[f'{x},{z}']=round(float(np.percentile(candidates,85)),1)
    print('Mapped trees',count,'estimated heights',len(canopy))
    (base/'src/city/blocks'/filename).write_text(json.dumps(canopy,sort_keys=True,separators=(',',':'))+'\n')
