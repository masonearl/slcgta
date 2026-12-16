"""Refresh the point-of-interest layer from the public Overpass API."""
from pathlib import Path
import json
import subprocess
import unicodedata
from collections import Counter
import os
import sys
from urllib.parse import urlparse
from districts import districts
area=sys.argv[1] if len(sys.argv)>1 else ''
def inside(x,z):
    if not area: return -2110<x<5190 and -1610<z<4190
    left,top,width,height,_=districts[area]
    return left+65<x<left+width-65 and top+65<z<top+height-65
def https(url):
    p=urlparse(url or '')
    return p.scheme=='https' and p.hostname and '.' in p.hostname and not p.username

ROOT = Path(__file__).resolve().parents[1]
cache = Path(os.environ.get('SLC_CACHE','.local/geo'))
cache.mkdir(exist_ok=True,parents=True)
source = cache / ('valleypois-east.json' if area else 'pois.json')
QUERY = '''[out:json][timeout:90][bbox:40.738,-111.916,40.794,-111.824];
(
 nwr["amenity"~"^(restaurant|cafe|fast_food|bar|pub|food_court|ice_cream|biergarten)$"];
 nwr["shop"]["name"];
 nwr["tourism"~"^(museum|attraction|viewpoint|gallery|hotel)$"]["name"];
 nwr["leisure"="park"]["name"];
 nwr["name"~"City Creek|City and County Building|Salt Lake Temple|Tabernacle|Conference Center|Temple Square|Cathedral of the Madeleine|FamilySearch Library|Eccles Theater|Abravanel Hall|Capitol Theatre|Salt Palace|Salt Lake City Public Library|Delta Center|Gateway|Harmons|Lion House|Beehive House|Joseph Smith Memorial Building"];
);out center;'''
if area: QUERY=QUERY.replace('40.738,-111.916,40.794,-111.824','40.647,-111.8731,40.7383,-111.7877')
if not source.exists():
    tmp = source.with_suffix('.tmp')
    subprocess.run(['curl','-fsSL','--compressed','--retry','3','-A','slcgta.dev (github.com/masonearl/slcgta)',
                    'https://overpass-api.de/api/interpreter','--data-urlencode','data='+QUERY,'-o',str(tmp)],check=True)
    if not json.loads(tmp.read_text()).get('elements'):
        raise RuntimeError('Overpass returned no places')
    tmp.replace(source)
data=json.loads(source.read_text())
features=[]
def normalize(name):
    return ''.join(c for c in unicodedata.normalize('NFKD',name.lower()) if c.isalnum())
# Cross-check names inside the two blocks of the center against the mall directory.
# This flag identifies a listed tenant, not an exact storefront or open status.
mall_names={'brio','caferio','chickfila','costavida','eclair','haagendazs','jdawgs',
            'jeevas','johnnyrockets','kneadersbakerycafe','mcdonalds','nordstromebar',
            'nordstromgrill','osakajapan','popeyes','salylimon','sevenbrothers',
            'shakeshack','subway','thecapitalgrille','thecheesecakefactory','vitalitybowls'}
for row in data['elements']:
    pos=row.get('center',row)
    tags=row.get('tags',{})
    name=tags.get('name','').strip()
    if not name or 'lat' not in pos or tags.get('access')=='private': continue
    x=round((pos['lon']+111.88821725)*84417.566)
    z=round((40.77743235-pos['lat'])*111049.61)
    if not inside(x,z): continue
    key=normalize(name)
    mall=-486<x<0 and 895<z<1142
    listed=key in mall_names and (mall or key=='thecapitalgrille')
    amenity=tags.get('amenity','')
    if amenity in ['restaurant','fast_food','ice_cream','food_court'] or listed: cat='Dining'
    elif amenity=='cafe': cat='Cafés'
    elif amenity in ['pub','bar','biergarten']: cat='Bars'
    elif tags.get('shop')=='bakery':cat='Cafés'
    elif tags.get('shop'):cat='Shops'
    elif tags.get('tourism')=='hotel':cat='Hotels'
    elif tags.get('leisure')=='park':cat='Parks'
    elif tags.get('tourism') or (tags.get('building') and name!='City Creek Center'):cat='Landmarks'
    else:continue
    if 'disused' in tags or tags.get('abandoned')=='yes':continue
    if any(normalize(q['name'])==key and (q['x']-x)**2+(q['z']-z)**2<(65 if mall else 28)**2 for q in features):continue
    item={'name':name,'x':x,'z':z,'category':cat}
    address=' '.join(tags[k] for k in ('addr:housenumber','addr:street') if tags.get(k))
    if address:item['address']=address
    if cat in ('Dining','Cafés','Bars'):
        menu=tags.get('website:menu',tags.get('menu'))
        site=tags.get('website',tags.get('contact:website'))
        if https(menu):item['menu']=menu
        if https(site):item['site']=site
    if name=='Tulie Bakery':
        item['menu']='https://tuliebakery.com/'
        item['address']='863 East 700 South'
    if listed:item['directory']=True
    if mall or listed:item['mall']=True
    features.append(item)

for row in (r for file in ([districts[area][4]] if area else ['data','south','east']) for r in json.loads((cache/(file+'.json')).read_text())['elements']):
    tags=row.get('tags',{})
    name=tags.get('name','').strip()
    outline=row.get('geometry',[])
    if not name or not outline or not tags.get('building') or tags['building'] in ['house','detached','shed','garage','semidetached_house']:continue
    east=[(p['lon']+111.88821725)*84417.566 for p in outline]
    south=[(40.77743235-p['lat'])*111049.61 for p in outline]
    x,z=round((min(east)+max(east))/2),round((min(south)+max(south))/2)
    if not inside(x,z):continue
    if any(normalize(q['name'])==normalize(name) and (q['x']-x)**2+(q['z']-z)**2<80**2 for q in features):continue
    item={'name':name,'x':x,'z':z,'category':'Buildings'}
    address=' '.join(tags[k] for k in ('addr:housenumber','addr:street') if tags.get(k))
    if address:item['address']=address
    features.append(item)
if not area:
    # Public names missing from the way-only query. OSM nodes 13948771923
    # and 9268067088 locate the building and branch. Keep homes out.
    for title,x,z,addr in [
          ('Seraph',94,942,'136 East South Temple'),
          ('Bank of Utah · City Creek',207,1044,'50 South 200 East'),
          ('179 Social Hall',200,989,'179 East Social Hall Avenue')]:
        if not any(normalize(q['name'])==normalize(title) for q in features):
            features.append(dict(name=title,x=x,z=z,category='Buildings',address=addr))
if area=='holladay':
    # OSM trailhead node 706861963. Route to the adjacent parking aisle.
    features.append(dict(name='Mount Olympus Trailhead',x=6920,z=13868,category='Landmarks',address='5789 Wasatch Boulevard'))
features.sort(key=lambda item:item['name'].casefold())
out={'snapshot':data['osm3s']['timestamp_osm_base'],'places':features}
print(out['snapshot'],len(features),Counter(f['category'] for f in features),sum(1 for f in features if f.get('directory')))
(ROOT/'public/geo'/area/'places.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
