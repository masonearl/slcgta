# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely>=2"]
# ///
"""Fit street-level signs to occupied building edges. OSM-derived, ODbL."""
from pathlib import Path
import json
import math
from shapely import Polygon,LineString,Point,STRtree
from shapely.ops import nearest_points

root=Path(__file__).resolve().parents[1]/'public'/'geo'
for base in (root,root/'sugar',root/'millcreek',root/'holladay'):
    data=json.loads((base/'slc.json').read_text())
    places=json.loads((base/'places.json').read_text())['places']
    def pairs(flat):
        return [(x/10,y/10) for x,y in zip(flat[::2],flat[1::2])]
    roads=STRtree([LineString(pairs(a)) for a in data['roads'] if len(a)>3])
    buildings=[]
    for i,row in enumerate(data['buildings']):
        if row[2] in [0,1,2] or len(row)<9 or data.get('partBases',{}).get(str(i)):continue
        poly=Polygon(pairs(row[3:]))
        if poly.area>50 and poly.is_valid:buildings.append(poly)
    boxes=STRtree(buildings)
    used=[]
    signs=[]
    for i,p in sorted(enumerate(places),key=lambda t:t[1]['category']=='Shops'):
        if p['category'] not in ('Dining','Bars','Shops','Cafés','Hotels') or p.get('mall'):continue
        pt=Point(p['x'],p['z'])
        if (pt.x>-90 and pt.x<10 and 1295<pt.y<1375) or (1850<pt.x<1876 and 2540<pt.y<2570):continue
        if (230<pt.x<492 and 1870<pt.y<2100) or (2900<pt.x<4600 and pt.y<2250):continue
        if ('Tulie' in p['name'] or 'Delta Center' in p['name']):continue
        if 10<pt.x<235 and 907<pt.y<1126:continue  # Social Hall custom façades
        nearest=boxes.geometries[boxes.nearest(pt)]
        if nearest.distance(pt)>1.5:continue
        options=[]
        pts=list(nearest.exterior.coords)
        for (x,z),(u,v) in zip(pts,pts[1:]):
            size=math.hypot(u-x,v-z)
            if size<4.5:continue
            a,b=(u-x)/size,(v-z)/size
            d=max(2.2,min(size-2.2,(pt.x-x)*a+(pt.y-z)*b))
            px,pz=x+d*a,z+d*b
            point=Point(px,pz)
            if point.distance(pt)>25:continue
            curb=roads.geometries[roads.nearest(point)]
            target=nearest_points(point,curb)[1]
            length=target.distance(point)
            if not 3<length<42:continue
            nx,nz=-b,a
            facing=(target.x-px)*nx+(target.y-pz)*nz
            if facing<0:nx,nz=-nx,-nz
            if abs(facing)<.78*length:continue
            path=LineString([(px+.25*nx,pz+.25*nz),target])
            if len(boxes.query(path,predicate='intersects')):continue
            width=min(9.4,2*min(d,size-d)-.46)
            if any(math.hypot(xx-px,zz-pz)<(w+width)/2+.6 for xx,zz,w in used):continue
            options.append((point.distance(pt)+.4*length,px,pz,nx,nz,width))
        if options:
            _,x,z,nx,nz,w=min(options)
            used.append((x,z,w))
            signs.append([p['name'],round(x,2),round(z,2),round(nx,4),round(nz,4),round(w,2)])
    print(base.name,len(signs))
    (base/'fronts.json').write_text(json.dumps(signs,separators=(',',':'))+'\n')
