# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely>=2.1"]
# ///
"""Index every baked outline against a street block. OSM-derived, ODbL 1.0."""
from pathlib import Path
import json
import re
from shapely import LineString, Polygon, STRtree, box, union_all
from shapely.ops import polygonize
from districts import districts

ROOT = Path(__file__).resolve().parents[1]
AREAS = {'central': (-2120,-1620,5200,4200)}
for name,(x,z,width,height,_) in districts.items():
    AREAS[name] = (x+64,z+64,x+width-64,z+height-64)
# Use the original large blocks downtown. A street such as Social Hall Ave
# is a feature within that block. Preserve the smaller Avenues network.
DOWNTOWN = box(-1720,897,1550,4160)
GRID = re.compile(r'^((?:\d+00 (?:North|South|East|West))|(?:Main|State) Street|(?:West|North|South) Temple|Broadway)$')

def pairs(flat):
    return [(x/10,z/10) for x,z in zip(flat[::2],flat[1::2])]

def bake(key,limits):
    directory = ROOT/'public'/'geo'/('' if key=='central' else key)
    data = json.loads((directory/'slc.json').read_text())
    roads,names=[],[]
    for row,name in zip(data['roads'],data['roadNames']):
        if not name:continue
        line = LineString(pairs(row))
        if line.length<.1:continue
        if DOWNTOWN.covers(line.interpolate(.5,normalized=True)) and not GRID.match(name):continue
        names.append(name)
        roads.append(line)
    # Split at real crossings. Drop traffic islands and the thin gaps
    # between pairs of carriageways. Retain open edges in the audit.
    edges=STRtree(roads)
    playable=box(*limits)
    cells=[]
    for poly in polygonize(union_all(roads,grid_size=.1)):
        if poly.area<1700 or poly.buffer(-10).is_empty or not playable.covers(poly):continue
        border=poly.exterior
        sides=set()
        for i in edges.query(border,predicate='dwithin',distance=.16):
            if roads[i].intersection(border.buffer(.16)).length>4:
                sides.add(names[i])
        if len(sides)<2:continue
        p=poly.centroid
        geom=[[round(x,1),round(z,1)] for x,z in border.simplify(.8).coords[:-1]]
        # IDs are independent of sort order. Verify the footprint list after
        # each data refresh, including any merged or split blocks.
        label=f'{key}-{round(p.x)}-{round(p.y)}'
        cells.append((poly,dict(id=label,streets=sorted(sides),ring=geom,buildings=[])))
    def order(cell):
        poly,record=cell
        x,z=poly.centroid.coords[0]
        if key=='central' and 'State Street' in record['streets'] and 900<z<4150:
            return (0,round((z-1015)/242),int(x<0),z)
        return (1,round(abs(x)/240),round(abs(z-1000)/245),z,x)
    cells.sort(key=order)
    index=STRtree([p for p,_ in cells])
    outside=[]
    for i,b in enumerate(data['buildings']):
        shape=Polygon(pairs(b[3:])).buffer(0)
        if shape.is_empty:
            outside.append(i)
            continue
        pt=shape.representative_point()
        j=index.nearest(pt)
        # An unmatched footprint should remain visible as a gap instead
        # of being credited to a distant closed polygon.
        if j is None or cells[j][0].distance(pt)>1:
            outside.append(i)
        else:
            cells[j][1]['buildings'].append(i)
    # The 400 South carriageways are far enough apart for these TRAX
    # medians to survive the width filter. Only exclude reviewed, empty
    # strips. Other zero-outline blocks can be parks or open space.
    if key=='central':
        medians={
            'central-122-1865': (['200 East','400 South','State Street'],box(4,1852,242,1877)),
            'central--118-1864': (['400 South','Main Street','State Street'],box(-235,1852,-9,1876)),
        }
        for i in range(len(cells)-1,-1,-1):
            poly,entry=cells[i]
            if entry['id'] not in medians:continue
            streets,bounds=medians[entry['id']]
            if entry['buildings'] or entry['streets']!=streets or not bounds.covers(poly):
                raise ValueError('Recheck the 400 South Red Line median '+entry['id'])
            del cells[i]
    print(key,len(cells),'closed blocks,',len(outside),'unassigned building parts')
    if key=='central':
        for _,entry in cells[:5]:
            print(entry['id'],entry['streets'],len(entry['buildings']))
        print(cells[0][1])
    return dict(timestamp=data['timestamp'],blocks=[entry for _,entry in cells],unassigned=outside)

if __name__=='__main__':
    all_areas={key:bake(key,limits) for key,limits in AREAS.items()}
    reviews=json.loads((ROOT/'docs/blocks/reviews.json').read_text())
    for k,review in reviews.items():
        model=json.loads((ROOT/'src/city/blocks'/(review['model']+'.json')).read_text())
        if k!=model['id']:
            raise ValueError('Review points to the wrong model')
        area=all_areas[k.split('-')[0]]
        record=next(b for b in area['blocks'] if b['id']==k)
        record['review']=review
        record['models']=model['buildings']
        samples=ROOT/'docs/blocks'/(review['model']+'-heights.json')
        if samples.exists():
            survey=json.loads(samples.read_text())
            record['profiles']={bounds:[v['rise'] for v in survey[name]['samples']]
                for building in model['buildings'] for bounds,name in building['parts'] if name in survey and not survey[name].get('exclude')}
    out=ROOT/'public'/'blocks'/'data.json'
    out.write_text(json.dumps(all_areas,separators=(',',':')).replace('},{"id":','},\n{"id":')+'\n')
