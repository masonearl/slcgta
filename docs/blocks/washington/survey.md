# Washington Square · Salt Lake City and County Building

[Block 9](https://slcgta.dev/blocks/#central/central-123-1991) runs from State Street to 200 East between 400 South and 500 South. The December 16, 2026 pass covers the exterior and the public grounds. Approach from [200 East](https://slcgta.dev/?view=squarein), turn into the north drive and follow the curve past the planted island. The [frontage lane](https://slcgta.dev/?view=squarecourt) links both parking rows. The [southern drive](https://slcgta.dev/?view=squareout) returns to 200 East.

## Why the queue changed

The old candidate immediately north of the park was a strip between parallel carriageways of 400 South. The atlas orthophoto and the mapped [north](https://www.openstreetmap.org/way/417358659) and [south](https://www.openstreetmap.org/way/737747081) carriageways agree with two intervening [Red Line](https://www.openstreetmap.org/way/145012014) [tracks](https://www.openstreetmap.org/way/1025530504). The strip contained zero outlines. The indexer excludes only `central-122-1865` after checking the streets, bounds and empty footprint list. Traffic, rail geometry and the 23,665 assigned parts are unchanged.

## One building, sixteen indexed parts

The [OSM parent](https://www.openstreetmap.org/way/33155164) supplies a 78-vertex ground outline. The [part table](../../../src/city/blocks/washington.json) matches all sixteen baked shapes by their bounds and checks them against the detailed outlines in the [sampler](../../../scripts/washington.py). Five smaller features survive only in the [21 roof profiles](../washington-heights.json). Samples describe the highest surface over a cell. Overlapping envelopes include upper stages, so using the maximum for the entire building would give the wings the height of the clock tower.

| Baked IDs | Physical feature and side | Evidence and treatment |
| --- | --- | --- |
| 22 | Four-sided central clock and belfry | The 95th percentile is 67.8 m. The narrower lantern, way 1319415971, has only four cells and reaches 76.1 m. Retained the tapered decorative tip at 78.4 m, an estimate. Four Roman numeral faces show a fixed time. |
| 23 | Main east and west walls, long north–south ridge | Median 28.8 m over 2,160 cells. Kept the lower slate roof below the overlapping tower and recessed sides. Round bays project from the central run. |
| 24, 25, 26, 27 | Entry towers in NE, NW, SW, SE order | Upper slopes at 37.4, 37.7, 37.2 and 37.5 m. Four steep hips flank the arcades, with narrow metal finials above the scan. |
| 28, 29, 30, 31 | Intermediate gables and projecting bays in NE, NW, SW, SE order | Upper surfaces at 29.5, 29.8, 29.5 and 29.6 m. The separate small caps on ways 1319415981, 1319415982, 1319415983 and 1319415985 have only 7–10 usable cells apiece. Cone proportions are repeated where returns disagree. |
| 32, 37 | North and south entrance pavilions | Both have 31.1 m upper slopes and 36.5 m highest cells. Cut back the two recessed shoulders on each end and raised the roof and central finial. |
| 33, 34, 35, 36 | NW, NE, SE and SW corner wings | Raised the previous 30.4 m roof peaks to 34.8, 34.8, 34.8 and 34.7 m respectively. Dormers, iron cresting and eaves remain procedural. |

The [National Register description](https://npgallery.nps.gov/GetAsset/598cddb8-5c94-4c01-a7f4-a4af40be66d2#page=2), [SAH Archipedia](https://sah-archipedia.org/buildings/UT-01-035-0032), [Library of Congress survey](https://www.loc.gov/pictures/item/ut0168/) and [Utah Geological Survey](https://geology.utah.gov/popular/rocks-minerals/building-stones-of-downtown-salt-lake-city/stop-22/) inform the massing and rough Kyune sandstone. [Public exterior photographs](https://commons.wikimedia.org/wiki/Category:Salt_Lake_City_and_County_Building) show grouped pink shafts, deep arched openings, curved entrance lettering, dark roof planes, carved capitals and honey-coloured door frames. The game draws original geometry and textures for those details.

## Perimeter and public grounds

Approximate distances below measure from the atlas road line to the closest ground wall. They include space reserved for the carriageway. The building has civic lettering and no verified commercial storefronts on this block.

| Approach | Ground-level review |
| --- | --- |
| [State Street](https://slcgta.dev/?view=squarestate), about 92 m | The historic west front has a triple arcade, glazed centre doors, pink column groups, loggia and clock. The axial paved path runs past the flag and [School Children’s Monument](https://slcgta.dev/?view=schoolmonument). [Walk the west steps](https://slcgta.dev/?view=countywest). The State side also has two mapped pay stations and a curved garden path. |
| [400 South](https://slcgta.dev/?view=squarenorth), about 67 m | A narrower axial walk between lawns leads to the [north portal](https://slcgta.dev/?view=countynorth). One broad arch, a balcony, stone gable and two small reliefs distinguish the end elevation. The relief sites are mapped as Jeff Eakle’s dinosaur carvings. The paired stone motifs are schematic. The [northeast corner](https://slcgta.dev/?view=squarene) has a bronze study and the [northwest](https://slcgta.dev/?view=squarenw) is heavily planted. |
| [200 East](https://slcgta.dev/?view=squareeast), about 98 m | The map marks the [east doors](https://slcgta.dev/?view=countyeast) as the main entrance and a further doorway south of the southeast arcade tower. The [mapped stair](https://www.openstreetmap.org/way/1234653093) runs about 3.9 m. Two concrete drives flank a planted promenade and cross the sidewalk. The [north](https://www.openstreetmap.org/way/1234661425) and [south](https://www.openstreetmap.org/way/1234661426) parking rows have seven and six spaces. Two wider southern bays and one additional mapped accessible position are indicated. The precise striping and the third space’s approach are unresolved. |
| [500 South](https://slcgta.dev/?view=squaresouth), about 80 m | A tree-lined path connects the [south entrance](https://slcgta.dev/?view=countysouth) to the sidewalk, passing the pair of round garden walks. The two end wings frame a single arch with handrails. Mature canopy partially hides the tower from the [southwest](https://slcgta.dev/?view=squaresw) and [southeast](https://slcgta.dev/?view=squarese). |

- The [park survey](../../../src/city/blocks/washington-street.json) includes 46 footway lines, 20 grass polygons, 13 garden outlines, three service lines, three flagpoles, ten street lights and 165 trees. The ground shader paints a continuous grass base cut by the paths, pavement and beds. Service widths, apron limits, planting colours, sidewalk stripes and individual paving joints are estimates. A flag of unknown type stays furled.
- The city describes [over 90 period-style lights](https://www.slc.gov/blog/2017/03/07/mayor-jackie-biskupski-to-flip-ceremonial-switch-in-relighting-a-brighter-washington-square-park/). This pass fits 92 estimated poles along path edges, clear of mapped sites. They have independent collisions and night lighting. Street poles on State and 200 East remain inferred. The 109 mapped furnishings comprise 68 benches, 11 bicycle parking sites, 12 rubbish bins, 12 recycling bins, four hydrants and two pay stations. Seating faces the nearest walk or drive.
- The widened simulation of 400 South overlaps six tree positions and three street lamps. Their render positions move 0.3–2.4 m to the verge. The survey retains original decimetre coordinates in `treeSources` and `lampSources`. Of 165 trees, 147 have [lidar-based height estimates](../../../src/city/blocks/washington-trees.json) at their source locations. The others use scaled procedural heights. The renderer now looks up available measured heights south of Broadway too.
- The [city’s west monument record](https://saltlakepublicart.org/art/school-childrens-monument/) and [National Gallery description](https://www.nga.gov/artworks/118488-school-childrens-monument-and-flagpole-salt-lake-city-utah) show two bronze figures flanking one base. The separate [artwork node](https://www.openstreetmap.org/node/12372866408) lies about 8.5 m northeast of the [flagpole](https://www.openstreetmap.org/node/11467554074). The model uses the pole and the city’s 70-foot height. [May We Have Peace](https://slcgta.dev/?view=peacemonument) stands near 200 East and 400 South, with pose and material informed by the [public art collection](https://saltlakepublicart.org/art/may-we-have-peace/). Both sculptures and plaques are simplified original studies.

## What still needs a reference

- A current lamp and planting plan, field photos for the perimeter posts, actual tree species and current replacement trees. The scan predates this review by three years.
- A dimensioned doorway survey for stair counts, rail positions, accessible route and the exact depth of the arcades. Four exterior stairs work on foot. The doors stop at the wall. No interior or claim of public entry hours is included.
- Close views of all four roof sculptures, north reliefs, railings, tower restoration details and rear glazing. Small carvings, lettering, pinnacles and roof seams are approximations.
- The precise west flag base, monument plaque text and confirmation of the separate northwest pioneer marker mentioned by the [National Park Service](https://home.nps.gov/places/emigration-square.htm). No additional marker was placed without a reliable point. No inventory of temporary event fencing, banners or stalls is assumed.

## Reproducing the pass

With the [geography cache](../../../public/geo/README.md) in `SLC_CACHE`, run `uv run scripts/washington.py`, `uv run scripts/canopy.py` and `uv run scripts/blocks.py`. The OSM map extract was retrieved December 16, 2026. The sampler checks shapes against the game bake to within 16 cm. It samples one-metre first-return maxima inside a 10 cm inset, subtracting the median of 88 classified ground cells within 6 m of the east approach. The [2023 USGS survey](https://thor-f5.er.usgs.gov/ngtoc/metadata/waf/elevation/lidar_point_cloud/laz/UT_2023_SaltLakeCo_1_C24/USGS_LPC_UT_2023SaltLakeCo_C24_12TVL2413.xml) supplies the elevation data. Percentiles are 50, 95 and 100. Canopy heights use the local 85th percentile after excluding buildings and outliers.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Screenshots show the game. Reference photographs are linked only.

## Local verification

The production build ran in headless Chrome on December 16 with the floating labels hidden. The [18 atlas positions](https://slcgta.dev/blocks/#central/central-123-1991) cover driving on all four streets, four intersections, both garden drives and both ends of the internal lane, plus the four stairs and two monuments on foot. The [game captures](../README.md#washington-square--exterior-reviewed-december-16-2026) show the approach from State, the north drive, east entry and north walk at night.

The [collision tests](../../../tests/washington.test.mjs) sample each service segment at intervals of at most 0.5 m with a 1.2 m radius, check moving vehicles on three runs and exercise eight wall or step impacts. Walking checks climb each exterior flight to its landing. The first pass exposed an inferred signal in the north driveway and trunks intersecting the game’s widened 400 South. Moving the support preserved its signal timing and cleared the drive. The final tests use obstacles from the rendered trees, posts, street furniture and civic model.

| Local Chrome run | Interactive | Driving FPS | Driving p95 / max | Walking p95 / max |
| --- | ---: | ---: | ---: | ---: |
| 200 East, north drive | 1.87 s | 60.0 | 20 / 24 ms | 19 / 22 ms |
| South parking toward 400 South | 1.88 s | 60.0 | 19 / 22 ms | 20 / 22 ms |

These are animation-frame intervals at a 1,728 × 1,117 CSS viewport, device scale 2 and adaptive canvas width 1,823. Each run held forward for 5.8 seconds, reset, exited the car and walked for 3.3 seconds. The straight-line 200 East run ended stopped because the drive curves. The lane checks above cover the curved route separately. Neither timing run recorded an interval above 45 ms. The samples describe this machine and browser, with no mobile performance claim.
