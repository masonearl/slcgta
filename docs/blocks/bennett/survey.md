# Bennett block · State Street to 200 East, 100 South to 200 South

[Atlas](https://slcgta.dev/blocks/) · [State Street approach](https://slcgta.dev/?view=bennett) · [Beer Bar and Bar-X](https://slcgta.dev/?view=beerbar)

The December 16, 2026 inventory reconciles all 15 baked outlines to 13 groups on block `central-123-1262`. The block contains no through public street. Its parking approaches and the service aisle behind the federal building remain visible. The map shows an exterior interpretation. Doors, vehicle portals, upper decks and private courtyards do not imply access.

## Inventory and evidence

Each row uses the [mapped exterior and parent way](../../../src/city/blocks/bennett.json) and the corresponding [lidar patch](../bennett-heights.json). The first rise in each series anchors the rendered outline. Other samples capture local features and the range of elevations across the footprint. The sampled roof may sit below the parapet or the highest rooftop equipment.

| Street | Exterior and source | What the game represents |
| --- | --- | --- |
| State and 100 South | [Wallace F. Bennett Federal Building plaza, GSBS Architects](https://www.gsbsarchitects.com/landbennett) · [OSM outline](https://www.openstreetmap.org/way/595951312) | The 32.7 m office slab has a silver frame, projecting shades, green glass and diagonals. Two rooftop enclosures and a 4.9 m entry wing use separate samples. A low fountain, gridded lawn and bike racks occupy the plaza. |
| 100 South and 200 East | [102 Tower, Boyer](https://www.boyercompany.com/portfolio/102-tower/) · [outline](https://www.openstreetmap.org/way/595951268) | Pale concrete frame, tall glazed bays and a bevelled entrance on the mapped corner. The roof rises 37.6 m above the nearby curb. A 5.0 m rear projection and upper enclosures have separate profiles. |
| Interior, north | [Parking deck](https://www.openstreetmap.org/way/595951309) | A 16.2 m deck with the raised northeast enclosure. The lower ramp sample is recorded separately. Openings and parking stripes are estimates. |
| 200 East | [Liberty Crest, Boyer](https://www.boyercompany.com/portfolio/liberty-crest/) · [OSM parent](https://www.openstreetmap.org/way/595951948) | Three seven-storey wings surround two low courtyard decks. The model follows the recesses and adds a masonry base, cream and ochre upper bays and white balcony frames. Garage doors are approximate. |
| State | [Liberty Sky contractor](https://huntelectric.com/projects/171/liberty-sky-apartments) · [Engineering News-Record](https://www.enr.com/articles/55437-best-project-residential-hospitality-liberty-sky) · [parking](https://www.openstreetmap.org/way/1319342081) | The exposed concrete slab edges and dark glazing follow the footprint. The 69.1 m shoulders rise to a 79.4 m centre. The 14.1 m adjoining parking structure follows a separate way. The game simplifies balcony spacing and the summit. |
| State at 200 South | [2024 southwest photograph](https://commons.wikimedia.org/wiki/File:Maverik_Base_Camp,_185_S_State_St,_SLC,_UT,_SW_corner_2024-09-01.jpg) · [OSM outline](https://www.openstreetmap.org/way/595951347) | Maverik Base Camp keeps its chamfered corners, ribbon windows, red crown and west shop. A 50.6 m mechanical enclosure sits above a 45.9 m roof. |
| 200 South, west | [La Cevichería](https://www.visitsaltlake.com/listing/la-cevicheria/71461/) · [garage](https://www.openstreetmap.org/way/595951280) | The narrow shop has a 5.5 m roof. The 14 m garage uses its mapped entrance and two higher enclosures. Its parapet simplifies the sloping floor and central opening. |
| 200 South, east | [Taqueria 27](https://taqueria27.com/downtown-salt-lake-city) · [Bar-X and Beer Bar photograph](https://iproperties.com/partnership/bar-x-beer-bar/) · [Beer Bar](https://beerbarslc.com/gallery) · [165 East](https://www.openstreetmap.org/way/595951998) | Three single-storey shapes carry four shopfronts. The Bar-X and Beer Bar façades use original raised lettering, contrasting brick, coloured canvas, transom windows, a reader board, window trim and entrance bays. Door offsets, letter dimensions, reader-board copy, parapets and furniture are illustrative. There is no photographic texture or extracted logo. |
| Southeast corner | [Stratford listing](https://npgallery.nps.gov/AssetDetail/NRIS/82001754) · [2025 exterior photograph](https://jacobbarlow.com/2018/09/02/second-second-building/) · [rehabilitation](https://unphc.org/housing/stratford-hotel-apartments/) | Two upper courses of paired windows sit above street-level shops. Brick piers, trim and the deep cornice are simplified. The mapped roof rises 13.9 m above the curb. |

## Street layer

The [street inventory](../../../src/city/blocks/bennett-street.json) retains the source coordinates of 32 fixtures, six lamps, ten service segments, three parking areas, two entry canopies, a shelter outline and three parking portals. It includes four mapped boarding points. Their presence describes physical features, without asserting current transit service. The 200 South shelter is centred on the mapped structure. Several State Street objects move by up to 2.3 m toward the sidewalk to clear the rendered roadway. Parking stripes, shade frames, curb cuts and fountain jets are estimated. The public map contains 82 tree points, of which [79 have canopy estimates](../../../src/city/blocks/bennett-trees.json). The remaining three use generated proportions.

[Automated checks](../../../tests/bennett.test.mjs) compare the inventory to the block atlas, verify the collision polygons, test ten low-speed approaches across four perimeter streets, sample the east-west service aisle and the south driveway, walk the frontage at 200 South, and check the horizontal distance of each fixture centre from the roadway. The fixture check does not measure every projecting awning or overhang.

## Rebuild and limits

The [city geography notes](../../../public/geo/README.md) document the USGS 2023 lidar cache and USDA 2024 aerial reference. Both sources can predate alterations. The model uses first-return medians within the specified boxes, 0.65 m inside each wall, relative to the median classified ground within 6 m of the respective curb reference. Curb-relative measurements are approximate. Several decks, the service structures and 123 and 165 East have limited façade evidence. Current finish, occupancy, temporary signs, obscured walls and detailed roof equipment remain unverified.

The geometry and public feature data are derived from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The [OSM extract](https://api.openstreetmap.org/api/0.6/map?bbox=-111.88825,40.765,-111.88531,40.76722) is cached as `bennett.osm`. The game reads the checked-in outputs and does not request OSM at runtime. Photographs were used as visual references only.

After rebuilding the city and its cached lidar tiles, set `SLC_CACHE` to that cache directory. Start from the existing atlas. The scripts stop if the association with the baked footprints changes materially.

```sh
uv run scripts/bennett.py
uv run scripts/canopy.py
uv run scripts/blocks.py
node --test tests/bennett.test.mjs tests/blocks.test.mjs
```
