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
| Salt Lake City | 715 | 23,665 | 4,768 |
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

## City Creek East · Main Street to State Street, South Temple to 100 South

[Inspect the 30 outlines](https://slcgta.dev/blocks/#central/central--122-1018) · [Drive south on Main](https://slcgta.dev/?view=mercantile) · [Drive west on 100 South](https://slcgta.dev/?view=regent)

| Main Street in daylight | At twilight |
| --- | --- |
| ![ZCMI colonnade behind the rail tracks](views/mercantile.jpg) | ![The same frontage after sunset](views/mercantile-night.jpg) |

### Exterior review, December 16, 2026

The [model inventory](../../src/city/blocks/city-creek-east.json) groups 30 baked outlines into 14 named structures or wings. The [height file](city-creek-east-heights.json) associates each part with an OSM way. The [City Creek East plan](https://cra.utah.gov/wp-content/uploads/2023/02/WTC-directions-and-Parking-Map-CRAU.pdf#page=1), [architectural tour](https://mallmaverick.imgix.net/web/property_managers/1/properties/709/galleries/20240913222512/CCC_Architectural_Tour_Map___Text.pdf#page=1), NAIP layer and current [street map](https://www.openstreetmap.org/#map=19/40.76826/-111.88962) give the block layout. Recesses and setbacks come from the projected outlines. The gaps at the skybridge, food court and the curve of Regent Street remain open.

| Side | Exterior features and evidence | In-game approach |
| --- | --- | --- |
| Main Street | The [ZCMI restoration](https://tnemec.com/projects/zcmi-cast-iron-facade-restoration/) and [architectural history](https://sah-archipedia.org/buildings/UT-01-035-0056) inform the 42.67 m cast-iron frontage. Three groups of seven bays, columns, gold trim and an entrance canopy stand in front of Macy’s. The southern shop windows follow the wall jogs to the bridge and the south retail wing. | [Northbound](views/zcmi.jpg) · [Night](views/zcmi-night.jpg) · [Skybridge](views/mainbridge.jpg) |
| South Temple | The [Zions recladding](https://www.mhtn.com/portfolio-item/zions-bank-tower-reclad-renovation/) uses stone and glass. [Kirton McConkie](https://citycreekslc.com/building-kirton-mcconkie-building/) reports seven levels where the map shows six. The model uses six full frontage levels and a raised volume. [World Trade Center](https://citycreekslc.com/building-wtc/) has 12 mapped parts, including two 81.1 m shoulders, a central ridge near 93.7 m and a stepped stone base facing State. | [Zions](views/zions.jpg) · [50 East and Eagle Gate Tower](views/eagle.jpg) |
| State Street | The [KeyBank property sheet](https://images1.showcase.com/d2/wjXC_We6JPm31sSfctseDxLRSvgzFTNDVhADdpRYLig/document.pdf#page=2) shows a pale office grid. Its lower podium has separate shop fronts and a south lobby. The two food court wings and their west return enclose the public passage. The [Mountain States building](https://preservationutah.org/images/stories/pdf/HistoricDowntownSLCWalkingTourGuide.pdf#page=12) has narrow piers, a relief band and a Salt Lake Theatre plaque. | [From South Temple](views/court.jpg) · [Food court](views/keybank.jpg) · [Telephone building](views/exchange.jpg) |
| 100 South | The taller service wing sits next to the former exchange. [The Cheesecake Factory](https://shopcitycreekcenter.com/stores/the-cheesecake-factory) and [Brio](https://shopcitycreekcenter.com/stores/brio-tuscan-grille) flank Regent Street. [The Regent](https://www.openstreetmap.org/way/157327544) uses four outlines with curved glass, two roof levels and lower wings. At Main the [First Security building](https://images1.showcase.com/d2/ZO7DEwiwYZzxdl_8M74p1-hcqHcNLrke4SB3VpTFmuM/document.pdf#page=1) has a stepped footprint, arched street bays, projecting cornice and red lettering. | [Regent](views/regent.jpg) · [Brio](views/creek.jpg) · [First Security](views/deseret.jpg) |

### Ground observations and limits

- The [street observations](../../src/city/blocks/city-creek-street.json) include three doors, two parking portals, two driveways, 16 lamp positions and 62 other objects. The latter include 14 exterior rack sites, a rental kiosk, five directories, bins, benches, bollards, hydrants, a fountain and a sculpture marker. One rack point inside the department store is excluded. Eight object positions and one streetlight were adjusted by up to 2.65 m to clear tree pits and the rendered curbs. At the State Street approach press **E** in a vehicle to enter a [playable P1 interpretation](interiors.md). The other garage mouth remains an exterior detail.
- The [UTA schedule](https://gtfsfeed.rideuta.com/GTFS.zip) version `2026 DEC_20261216` confirms State Street stop 101604. Its boarding pole is separate from the [shelter footprint](https://www.openstreetmap.org/way/1525349226). South Temple stop 126521 is present in OSM and absent from this feed, so it has no bus sign here. All six modeled TRAX directions passed the stop-order check against that feed. The largest route sample offset was 22.6 m.
- The [USGS survey](../../public/geo/README.md) dates to 2023. For each part, the sampler takes the median of first-return maxima in one-metre cells, inset by 0.65 m, and subtracts median classified ground within six metres of a nearby curb. An optional box in metres uses the order min X, min Z, max X, max Z. The atlas shows sample ranges. The game applies the rises at the corresponding curb on its own terrain. Roof equipment placement, gable slopes and mechanical screens are estimates. Of 148 mapped trees, 143 have [canopy estimates](../../src/city/blocks/city-creek-trees.json). Five retain generated heights.
- The [merchant manual](https://mallmaverick.imgix.net/web/property_managers/1/properties/709/galleries/20260630170505/CCC_Merchant_Manual_June_2026.pdf#page=39) identifies plaza artworks. An original abstract bronze form marks the mapped sculpture site. The actual artworks are not reproduced. Current orthogonal photos would help confirm the exact grille pattern on the 100 South service wing, the small shop just above First Security on Main, individual tenant changes, east-facing doors, plaza art placement and rear façades. Store signs, ornament, display contents, window lighting and the height of the ZCMI crest are interpretive.
- Eleven approaches were inspected in Chrome in daylight and twilight with floating labels off. Each check also accelerated, exited the car and walked. [Automated checks](../../tests/city-creek-east.test.mjs) cover eight vehicle impacts, all 30 collision polygons, curb clearance and the passages through the shopping block. [The atlas test](../../tests/play.spec.mjs) checks 30 linked profiles and the ZCMI drive link.

On the local Chrome build, two 5.8-second acceleration runs from Main and State averaged 60.1 animation frames per second with 19 ms at the 95th percentile. The two 3.3-second walks had 95th percentiles of 19 ms and 21 ms. Both used a 1728 × 1117 viewport at 2× scale and an adaptive 1823 px render width. The starting overlay cleared in 5.43 s and 4.85 s. These short samples measure browser frame callbacks on one machine. Network load times and other devices will vary.

Run `uv run scripts/city_creek_east.py`, `uv run scripts/canopy.py` and `uv run scripts/blocks.py` in sequence with the same `SLC_CACHE` as the city bake. The first command fetches a small OSM extract if absent. It requires the two existing reduced lidar tiles 12TVL2413 and 12TVL2513. Recheck the doors, cutouts, stop codes and roof samples if the map or feed changes.

## Bennett block · exterior reviewed December 16, 2026

The [15 outlines and parts](https://slcgta.dev/blocks/#central/central-123-1262)
between State, 200 East, 100 South and 200 South form 13 groups. The
[perimeter inventory](bennett/survey.md) records the façade references,
lidar sampling, mapped fixtures and remaining approximations.

| Approach | In-game views |
| --- | --- |
| State and 100 South | [Federal Building](views/bennett.jpg) · [Plaza](views/plaza.jpg) · [North entrance](views/federal.jpg) |
| 200 East | [102 Tower](views/tower102.jpg) · [Liberty Crest](views/crest.jpg) |
| 200 South | [Stratford](views/stratford.jpg) · [Beer Bar](views/beerbar.jpg) · [Bar-X at night](views/beerbar-night.jpg) · [Parking deck](views/southdeck.jpg) |
| State | [Maverik](views/maverik.jpg) · [Liberty Sky](views/sky.jpg) · [South entrance](views/liberty.jpg) |

All 11 approaches were checked in Chrome with labels off by day and at
twilight. Each check also accelerated, left the vehicle and walked. The
200 South review led to a paved apron and brighter lettering above Beer Bar.
A short local acceleration run from [Beer Bar](https://slcgta.dev/?view=beerbar)
averaged 60.0 animation frames per second with a 19 ms 95th percentile.
The walk averaged 60.2 with a 21 ms 95th percentile. Both ran at 1728 × 1117
and 2× scale with adaptive resolution. Performance varies by device.

## Regent Street · exterior reviewed December 16, 2026

[Main to State, 100 South to 200 South](https://slcgta.dev/blocks/#central/central--123-1260) contains 28 outlines in 22 groups. The [survey and photographic references](regent/survey.md) cover the four perimeter streets and the interior approaches, including drive-through clearance beneath Regent Street Garage.

| View from Main | View from State |
| --- | --- |
| [![Eccles Theater at twilight](views/eccles-night.jpg)](https://slcgta.dev/?view=eccles) | [![Orpheum building on State](views/workbox.jpg)](https://slcgta.dev/?view=workbox) |

All 17 approaches were checked in Chrome with labels hidden by day and at twilight. The [Walker beacon](views/walker-beacon.jpg) is easiest to see by tilting the camera up. Starting from [Eccles](https://slcgta.dev/?view=eccles), a local 1728 × 1117 run at 2× scale with adaptive resolution averaged 59.7 fps driving and 60.2 fps on foot. The 95th percentile was 21 ms in each case. One driving frame took 62 ms. This short run measures one device.

## Edison Street · exterior reviewed December 16, 2026

[State to 200 East, 200 South to 300 South](https://slcgta.dev/blocks/#central/central-123-1498) covers 41 outlines in 25 groups. The [survey and photographic references](edison/survey.md) distinguish 40 curb-relative lidar heights, an open transit shelter and a separate interpretation of The Edison construction site. The 19 driving views include the walk between the two Aster towers, the Edison storefronts and the recessed Broadway cinema entrance.

| State Street | Edison Street |
| --- | --- |
| [![Two Aster buildings on State](views/aster.jpg)](https://slcgta.dev/?view=aster) | [![Roctaco after dark](views/roctaco-night.jpg)](https://slcgta.dev/?view=roctaco) |

A local Chrome run at 1728 × 1117 and 2× scale with adaptive resolution started at The Aster. Driving averaged 60.1 fps with a 19 ms 95th percentile frame and a 21 ms maximum. Walking averaged 60.2 fps with a 21 ms 95th percentile and a 23 ms maximum. The first load took 5.0 seconds. These short measurements apply to this device.

## Gallivan Center · exterior reviewed December 16, 2026

[Main Street to State Street, 200 South to 300 South](https://slcgta.dev/blocks/#central/central--122-1497) covers 33 outlines in nine groups. The [survey, photographic references and limits](gallivan/survey.md) describe the two Main Street towers, Brooks Arcade, Marriott, the garage, café row and plaza. Try the [stage](https://slcgta.dev/?view=stage), [hall](https://slcgta.dev/?view=hall) or [rink](https://slcgta.dev/?view=rink) on foot. The car stays on Gallivan Avenue.

| Weechquootee Place | State and Broadway |
| --- | --- |
| [![Drive under the bridge](views/gallivan-skywalk.jpg)](https://slcgta.dev/?view=skywalk) | [![Brooks Arcade on the corner](views/gallivan-arcade.jpg)](https://slcgta.dev/?view=arcade) |

The skywalk approach in local Chrome at 1728 × 1117 and 2× scale with adaptive resolution took 5.3 seconds to load. Driving averaged 60.0 fps with a 19 ms 95th percentile and 31 ms maximum. Walking averaged 60.2 fps with a 19 ms 95th percentile and 23 ms maximum. These short measurements apply to this device.

## City Centre and the Downtown Complex · exterior reviewed December 16, 2026

[State Street to 200 East, 300 South to 400 South](https://slcgta.dev/blocks/#central/central-123-1742) covers twelve outlines in seven groups. The [street survey](city-centre/survey.md) documents the state office plaza, Red Lotus Bistro, City Centre’s bronze glazing and the parking areas. Try the [Brighton Bank drive](https://slcgta.dev/?view=banklane), the [Metro service lane](https://slcgta.dev/?view=metrolane) and the [covered walk](https://slcgta.dev/?view=centrewalk).

| Inside the Brighton drive | City Centre from 400 South |
| --- | --- |
| [![Car inside the bank drive](views/centre-banklane-motion.jpg)](https://slcgta.dev/?view=banklane) | [![City Centre glass and brick at twilight](views/centre-citycentre-night.jpg)](https://slcgta.dev/?view=citycentre) |

All 16 approaches were checked in Chrome with floating labels hidden by day and at twilight. A short [State Street](https://slcgta.dev/?view=lotus) run on one local machine at 1728 × 1117 and 2× scale with adaptive resolution took 3.98 seconds to load. Driving averaged 60.0 fps and walking 60.1 fps. Both had a 19 ms 95th percentile frame time.

## Exchange Place · exterior reviewed December 16, 2026

[Main Street to State Street, 300 South to 400 South](https://slcgta.dev/blocks/#central/central--122-1742) includes 27 footprints, 51 roof samples and 95 mapped trees. Drive [Cactus Street](https://slcgta.dev/?view=cactus) to the [Stock Exchange](https://slcgta.dev/?view=mining), climb the [entrance steps](https://slcgta.dev/?view=stockwalk) or [walk between the twin towers](https://slcgta.dev/?view=bostoncourt). The [street survey](exchange/survey.md) records each frontage, service side, roof change and unresolved detail.

| Boston Building on Main | Stock Exchange from Cactus |
| --- | --- |
| [![Rounded corner and Main Street façade](views/exchange-boston.jpg)](https://slcgta.dev/?view=boston) | [![Car approaching the Stock Exchange](views/exchange-mining.jpg)](https://slcgta.dev/?view=mining) |

## Washington Square · exterior reviewed December 16, 2026

[State Street to 200 East, 400 South to 500 South](https://slcgta.dev/blocks/#central/central-123-1991) covers the City and County Building and park. The [survey](washington/survey.md) reconciles the 16 indexed parts, 21 lidar profiles, 165 trees and 109 pieces of mapped street furniture. The previously queued empty strip north of the park is a TRAX median. Removing it leaves the building inventory unchanged.

| Clock tower from State Street | Approaching from 200 East |
| --- | --- |
| [![City and County Building behind the west flagpole](views/washington-state.jpg)](https://slcgta.dev/?view=squarestate) | [![Driving past the east garden beds](views/washington-drive.jpg)](https://slcgta.dev/?view=squarein) |
| [![Clustered columns and the glazed fanlight](views/washington-east.jpg)](https://slcgta.dev/?view=countyeast) | [![North portal from the path at night](views/washington-north.jpg)](https://slcgta.dev/?view=countynorth) |

## Main to State · 400 South median checked December 16, 2026

The atlas aerial layer and the December 16 OpenStreetMap extract place the 4,415 m² polygon `central--118-1864` between the [westbound roadway](https://www.openstreetmap.org/way/105826041) and [two](https://www.openstreetmap.org/way/105826044) [eastbound segments](https://www.openstreetmap.org/way/1463850646). The two [Red Line](https://www.openstreetmap.org/way/145012014) [tracks](https://www.openstreetmap.org/way/1025530504) run through it. Four curves connect at Main, on ways 254604495, 348041602, 405168455 and 911971319. The extract identifies crossings, two switches and traffic controls. No building, building part or mapped tree falls inside. There are no façades, entries, business signs or roofs to model here.

The index now skips this empty median while preserving all 23,665 assigned parts and 4,768 unassigned outlines. The game roads, signal objects, collision geometry and train routes are unchanged. Exact signal hardware, track switch rendering and planting along the right of way remain unverified. This check establishes the building queue boundary only.

| Eastbound from Main | Westbound from State |
| --- | --- |
| [![Driving east on 400 South past the tracks](views/400-eastbound.jpg)](https://slcgta.dev/?view=quarters) | [![Driving west on 400 South toward Main](views/400-westbound.jpg)](https://slcgta.dev/?view=xmission) |

Checked both lanes and the [Main](https://slcgta.dev/?view=boston) and [State](https://slcgta.dev/?view=squarenw) approaches with place names hidden in daylight and twilight. Short local Chrome drives at 1,120 × 700 measured 18–19 ms at the 95th percentile. The rail collision and Exchange Place frontage tests passed.

**Next in the queue** is the [block from Main to State between 400 and 500 South](https://slcgta.dev/blocks/#central/central--122-1989). It has 21 indexed outlines and parts awaiting the full exterior survey.

Block boundaries, outline associations and tree positions are derived from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The atlas uses the same [USDA photography and USGS relief sources](../../public/geo/README.md) as the game. Screenshots show the game with its own modeled geometry.
