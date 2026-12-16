# Salt Lake block survey

[Open the block atlas](https://slcgta.dev/blocks/) · [Drive the first approach](https://slcgta.dev/?view=alta) · [Game](https://slcgta.dev/)

Work one perimeter at a time. The first block runs from State Street to 200 East between South Temple and 100 South. Social Hall Avenue crosses the interior. The next block is on the opposite side of State Street, from Main to State in the same row. Alternate sides heading south, then work outward. The ordered [block list](../../public/blocks/data.json) is independent of the game's 256 m terrain grid.

| Before | First exterior pass |
| --- | --- |
| ![Plain façades on the corner of South Temple](views/original.jpg) | ![Alta Club, Seraph, Belvedere and 95 State looking southeast](views/alta.jpg) |

## How to survey a block

1. Open the first unfinished block in the atlas. Check street names, split carriageways, alleys, gaps, paths and courtyards against the aerial layer. Correct bad boundaries before counting buildings.
2. Enumerate each outline and part. Group parts by OSM parent in a model file under [src/city/blocks](../../src/city/blocks/). Each key gives minimum X, minimum Z, maximum X, maximum Z in decimeters. Confirm heights and changes since the lidar flight. Record which details are estimates.
3. Check each street frontage against current reusable public data, architectural surveys and visual references. Include rooflines, materials, bays, sign locations, storefronts, setbacks, steps, crossings, planting and fixtures. Use original geometry. Leave private notes, saved lists, directions to homes and third-party imagery out of commits.
4. Keep ground-level collision aligned to the footprint. Check the car at low speed, walk the approaches and inspect the four perimeter streets without floating labels. Check the view after dark, look for duplicate signs, floating doors and blocked paths, and measure frame times. Save representative in-game screenshots with the sources and outstanding gaps.
5. Add a record to [reviews.json](reviews.json) and a link to a safe street position in [views.ts](../../src/city/blocks/views.ts). Rebuild the index with `uv run scripts/blocks.py`. Run `npm test`, `npm run build` and the browser tests. A changed footprint needs reconciliation before an existing model can be credited to the new shape.
6. Keep partial work **In review**. Use **Reviewed** after checking the individual features against the references and recording remaining approximation limits. Then advance to the next entry. If a reference is missing, describe the specific missing evidence and leave the item open.

## Coverage on December 16, 2026

| Area | Candidate blocks | Assigned outlines and parts | Outside a closed block |
| --- | ---: | ---: | ---: |
| Salt Lake City | 717 | 23,665 | 4,768 |
| Sugar House | 153 | 7,245 | 3,314 |
| Millcreek | 133 | 6,008 | 2,751 |
| Holladay | 265 | 8,615 | 2,404 |

The [indexer](../../scripts/blocks.py) polygonizes named roads. It uses major grid streets downtown, removes narrow medians and small islands, and assigns outlines by a point inside the polygon. Candidate boundaries can merge streets, split a superblock or cross at a bridge. They need human or reference review. The 13,237 unassigned records remain in the playable map and in the index under `unassigned`. They include open road networks, fringe areas and features outside the driving limits. The counts describe the baked ground layer. Separate custom models such as the Capitol and the stadium also need review in their respective blocks.

## Arena area · in progress

The [Door 5 approach](https://slcgta.dev/?view=delta), [400 West](https://slcgta.dev/?view=gateway),
[100 South](https://slcgta.dev/?view=parking) and [South Temple](https://slcgta.dev/?view=depot)
provide street checks around the arena. The depot is a custom relation-based
model and the garage follows a design packet. The [references and remaining
approximations](../../public/geo/README.md#delta-center) describe this pass.
The atlas still needs a full perimeter inventory here. This pass leaves the
downtown block review order unchanged.

## Social Hall · exterior reviewed December 16, 2026

The [model inventory](../../src/city/blocks/social-hall.json) associates 13 buildings with 17 mapped outlines or parts. The ground layer starts with eleven heights estimated from [USGS lidar](../../public/geo/README.md) and six from OSM. Eight buildings also have [specific roof samples](social-hall-heights.json). The code uses the mapped exterior polygon for each base and collision, with approximations for projecting trim, roofs and steps. It keeps 82 mapped trees. [The canopy sampler](../../scripts/canopy.py) uses first returns near the tree points, excludes building interiors and estimates heights for 75 trees. Seven use fallback proportions. Run it after baking the lidar cache and block index. The 2023 survey predates subsequent construction and landscaping.

| Street | Sources and details | Driving views |
| --- | --- | --- |
| State at South Temple | [Alta Club history](https://altaclub.org/history) and [Utah Geological Survey, stop 10](https://ugspub.nr.utah.gov/publications/public_information/pi-60.pdf#page=16). Sandstone, extended east wing, upper arcade, balcony, dormers and hipped roof. | [Corner](https://slcgta.dev/?view=alta) |
| State north of Social Hall | [SAH Archipedia](https://sah-archipedia.org/buildings/UT-01-035-0065) and [UGS stop 11](https://geology.utah.gov/popular/rocks-minerals/building-stones-of-downtown-salt-lake-city/stop-11/). O.C. Tanner has curved stair bays and a four-column entrance. The [Belvedere nomination](https://npgallery.nps.gov/NRHP/GetAsset/NRHP/12000271_text#page=4) informed the brick wings, courtyard, terra-cotta trim and balconies. | [Tanner](views/tanner.jpg) · [Belvedere](views/belvedere.jpg) |
| Social Hall Avenue | [SOM](https://www.som.com/projects/95-state-street-at-city-creek/) and the [meetinghouse description](https://newsroom.churchofjesuschrist.org/article/church-opens-new-meetinghouse-office-tower-salt-lake-city) informed the glass pavilion, steeple and podium. Eagle Gate Terrace has open parking bands above a retail base. | [Pavilion](views/social.jpg) |
| 100 South | [Limestone fins and glass tower](https://usenaturalstone.org/anchored-in-stone/) and [Harmons design](https://www.mhtn.com/portfolio-item/harmons-city-creek/). Rounded 95 State slab, high lobby, screened grocery garage, bright stair enclosures and street signage. | [95 State](views/state95.jpg) · [Harmons](views/harmons.jpg) |
| 200 East | [50 South](https://www.openstreetmap.org/way/595951190) and [179 Social Hall](https://www.openstreetmap.org/way/595951317). Recessed corners and office massing. The [bank directory](https://www.bankofutah.com/locations/city-creek) confirms the City Creek branch. The [leasing brochure](https://images1.showcase.com/d2/if4-VzNLaBKdXvS3nZLQYETCamgQiuh3ny7APygQU-s/document.pdf#page=2) informed the two visible office stories at 179. Window spacing, material and entrances are approximate. | [Looking southwest](views/east.jpg) |
| South Temple | [Seraph conversion](https://www.hines.com/properties/seraph-salt-lake-city), [engineering notes](https://www.thorntontomasetti.com/project/seraph-136-east-south-temple) and [municipal district survey](https://www.slcdocs.com/Planning/HLC/2013/STNR.pdf#page=31). Tower, podium, parking structure, porch and pitched roof at 174, red awning at 178. | [Looking west](views/temple.jpg) |

### What changed during the street review

The [roof sampler](../../scripts/social_roofs.py) reads USGS tile 12TVL2513 from the geography cache. Each entry compares the median elevation in a small rectangle with classified ground within six metres of a nearby curb. The game applies those rises to its terrain. Height ranges on the atlas summarize the sampled features. They are neither clearance measurements nor surveyed maxima.

- On South Temple, the [Alta Club confirms two parking levels](https://altaclub.org/hotel) at 164 East. The top deck is about 0.2 m above the north approach, with a local 5.0 m structure on the northwest corner. The previous model extended that tall structure across the entire lot. The 2023 returns at 174 put the lower roof near 7.4 m and the ridge near 9.5 m. [Big O Tires](https://www.bigotires.com/location/ut/salt-lake-city/178-e-south-temple-84111/044206) still lists its branch at 178.
- On State, the Alta Club roof rises from the outer slope to a long central ridge. O.C. Tanner has three roof steps around 12, 14 and 16 m above the curb. The Belvedere's wing is about 31 m. Individual chimneys, rooftop equipment, glass and signs remain approximations.
- At 200 East, the 50 South office has a roughly 29 m roof and recessed 34 m mechanical enclosure. The scan supports two lower roof bands at 179. The southeastern lot stayed open based on low returns and NAIP. The contents of that lot today still need a newer ground reference.
- Harmons now has mapped north and south doors, two garage openings facing Social Hall and two loading docks facing 100 South. The museum entrance faces the interior of the block. These are exterior details. The doors, garages and tunnel have no accessible interior in this build.
- [Street observations](../../src/city/blocks/social-street.json) cover 12 bike parking sites, eight bollards, eight parking kiosks, seven hydrants, two UTA stops, two benches, three bins and the Social Hall marker. The two stop codes agree with the December [UTA feed](https://gtfsfeed.rideuta.com/GTFS.zip). The shelter uses the centre of [its mapped polygon](https://www.openstreetmap.org/way/1525349227). Street objects have simple collision boundaries. Small shifts keep them away from the simulated curb, trunks and signals. Mapped drive lanes, tree pits and approximate stall paint are visual detail.

| Additional approach | View |
| --- | --- |
| South Temple garage and tire shop | [164–178 East](views/north.jpg) |
| State Street shelter | [State Street](views/stop.jpg) |
| Social Hall garage apron | [Day](views/garage.jpg) · [Twilight](views/garage-night.jpg) |
| Office entrance and bank | [179 Social Hall](views/office.jpg) · [Bank of Utah](views/bank.jpg) |
| 100 South after dark | [95 State](views/state95-night.jpg) |

All 13 saved street approaches were checked locally in Chrome with floating labels hidden, in daylight and at twilight. Each check also exercised acceleration and walking. A separate collision simulation drives into the building edges from eight positions. These checks cover exterior recognition and playability. Current views of the Seraph entrance, 174 East following the [2020 fire](https://www.sltrib.com/news/2020/07/03/fire-burns-big-o-tires/), window spacing on both eastern offices, exact sign dimensions and changes since the lidar flight remain useful future corrections.

To repeat this review after a new city bake, run `python3 scripts/social_hall.py` and `uv run scripts/social_roofs.py` against the same `SLC_CACHE` as `scripts/geo.py`, then `uv run scripts/blocks.py`. Inspect changed sample boxes, curb locations, portals and view positions before accepting a new survey.

**Next in the queue** is [Main Street to State Street, South Temple to 100 South](https://slcgta.dev/blocks/#central/central--122-1018). Its initial index contains 30 outlines and parts.

Block boundaries, outline associations and tree positions are derived from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The atlas uses the same [USDA photography and USGS relief sources](../../public/geo/README.md) as the game. Screenshots show the game with its own modeled geometry.
