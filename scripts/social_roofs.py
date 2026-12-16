# /// script
# dependencies = ["numpy","pyproj","laspy[lazrs]"]
# ///
import laspy,numpy as np
from pyproj import Transformer
from pathlib import Path
import os,json
# Survey windows in game metres, sampled directly from the public source.
# The low roof levels and upper structures need separate samples. A single
# percentile over the footprint misses both a stair core and an open deck.
base=Path(__file__).resolve().parents[1]
cache=Path(os.environ.get('SLC_CACHE','.local/geo'))
tf=Transformer.from_crs(6341,4326,always_xy=True)
xyz=[]
with laspy.open(cache/'2513.laz') as f:
    for chunk in f.chunk_iterator(500000):
        use=(chunk.X>42503500)&(chunk.X<42530000)&(chunk.Y>451327000)&(chunk.Y<451355000)
        if not np.any(use):continue
        x,z=tf.transform(chunk.X[use]*.01,chunk.Y[use]*.01)
        xyz.append(np.array([(x+111.88821725)*84417.566,(40.77743235-z)*111049.61,chunk.Z[use]*.01,chunk.classification[use]]))
x,z,h,code=np.hstack(xyz)
windows={
    'alta':((39,912),[(20.1,21.9,922,936),(31,58,925,932)]),
    'tanner':((23,958),[(30,33,953,962),(34,37,952,963),(38,40,955,962)]),
    'belvedere':((15,990),[(19,65,981,987)]),
    'deck':((169,914),[(162,183,919,941),(156,161,919,922)]),
    'shop':((196,915),[(192,200,936,941),(195,198,927,931)]),
    'tires':((214,916),[(206,216,920,926)]),
    'office':((200,1014),[(187,216,970,983),(188,216,995,1002)]),
    'bank':((225,1051),[(165,200,1033,1038),(162,193,1046,1056)]),
    'openSE':((190,1118),[(160,210,1083,1100)])
}
result={}
for name,((u,v),boxes) in windows.items():
    ground=h[(code==2)&((x-u)**2+(z-v)**2<=36)]
    assert len(ground)>5
    rows=[]
    for x0,x1,z0,z1 in boxes:
        samples=h[(x>=x0)&(x<x1)&(z>=z0)&(z<z1)&(code<7)]
        assert len(samples)>8
        rows.append(dict(box=[x0,x1,z0,z1],count=len(samples),rise=round(float(np.median(samples)-np.median(ground)),2)))
    result[name]=dict(curb=[u,v],samples=rows)
    print(name,[row['rise'] for row in rows])
(base/'docs/blocks/social-hall-heights.json').write_text(json.dumps(result,indent=2)+'\n')
