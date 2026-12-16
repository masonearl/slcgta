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
| Holladay | 94 | 3,561 | 1,737 |

The [indexer](../../scripts/blocks.py) polygonizes named roads. It uses major grid streets downtown, removes narrow medians and small islands, and assigns outlines by a point inside the polygon. Candidate boundaries can merge streets, split a superblock or cross at a bridge. They need human or reference review. The 12,570 unassigned records remain in the playable map and in the index under `unassigned`. They include open road networks, fringe areas and features outside the driving limits. The counts describe the baked ground layer. Separate custom models such as the Capitol and the stadium also need review in their respective blocks.

## Social Hall · in review

The [model inventory](../../src/city/blocks/social-hall.json) associates 13 buildings with 17 mapped outlines or parts. Eleven heights are estimates from the [USGS lidar](../../public/geo/README.md) and six come from OSM. The code uses the mapped exterior polygon for each base and collision, with approximations for projecting trim, roofs and steps. It keeps 82 mapped trees. [The canopy sampler](../../scripts/canopy.py) uses first returns near the tree points, excludes building interiors and estimates heights for 75 trees. Seven use fallback proportions. Run it after baking the lidar cache and block index. The 2023 survey predates subsequent construction and landscaping.

| Street | Sources and details | Driving views |
| --- | --- | --- |
| State at South Temple | [Alta Club history](https://altaclub.org/history) and [Utah Geological Survey, stop 10](https://ugspub.nr.utah.gov/publications/public_information/pi-60.pdf#page=16). Sandstone, extended east wing, upper arcade, balcony, dormers and hipped roof. | [Corner](https://slcgta.dev/?view=alta) |
| State north of Social Hall | [SAH Archipedia](https://sah-archipedia.org/buildings/UT-01-035-0065) and [UGS stop 11](https://geology.utah.gov/popular/rocks-minerals/building-stones-of-downtown-salt-lake-city/stop-11/). O.C. Tanner has curved stair bays and a four-column entrance. The [Belvedere nomination](https://npgallery.nps.gov/NRHP/GetAsset/NRHP/12000271_text#page=4) informed the brick wings, courtyard, terra-cotta trim and balconies. | [Tanner](views/tanner.jpg) · [Belvedere](views/belvedere.jpg) |
| Social Hall Avenue | [SOM](https://www.som.com/projects/95-state-street-at-city-creek/) and the [meetinghouse description](https://newsroom.churchofjesuschrist.org/article/church-opens-new-meetinghouse-office-tower-salt-lake-city) informed the glass pavilion, steeple and podium. Eagle Gate Terrace has open parking bands above a retail base. | [Pavilion](views/social.jpg) |
| 100 South | [Limestone fins and glass tower](https://usenaturalstone.org/anchored-in-stone/) and [Harmons design](https://www.mhtn.com/portfolio-item/harmons-city-creek/). Rounded 95 State slab, high lobby, screened grocery garage, bright stair enclosures and street signage. | [95 State](views/state95.jpg) · [Harmons](views/harmons.jpg) |
| 200 East | [50 South](https://www.openstreetmap.org/way/595951190) and [179 Social Hall](https://www.openstreetmap.org/way/595951317). Recessed corners and office massing. Exterior materials and window spacing need contemporary reference photographs. | [Looking southwest](views/east.jpg) |
| South Temple | [Seraph conversion](https://www.hines.com/properties/seraph-salt-lake-city), [engineering notes](https://www.thorntontomasetti.com/project/seraph-136-east-south-temple) and [municipal district survey](https://www.slcdocs.com/Planning/HLC/2013/STNR.pdf#page=31). Tower, podium, parking structure, porch and pitched roof at 174, red awning at 178. | [Looking west](views/temple.jpg) |

Open checks include newer street photos for 174 and 178 East following the [2020 fire](https://www.sltrib.com/news/2020/07/03/fire-burns-big-o-tires/), deck levels at Alta Club parking, the northeast and southeast lots, actual sign sizes, paving joints and the final Seraph entrance. Exterior glass is illustrative. The museum tunnel and indoor spaces are outside this pass.

Block boundaries, outline associations and tree positions are derived from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The atlas uses the same [USDA photography and USGS relief sources](../../public/geo/README.md) as the game. Screenshots show the game with its own modeled geometry.
