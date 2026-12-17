# Salt Lake City geographic data

This folder contains the offline data for central Salt Lake City, Sugar House, Millcreek and Holladay. The assets are distributed separately from the MIT-licensed game code. Source data was retrieved on December 16, 2026.

## Credits and reuse

- **© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)**. The modified geographic database in [slc.json](slc.json) and the derived [street](streets.png) and [contact shadow](shadows.webp) maps are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep the attribution and license with copies. The overlapping central snapshots are dated December 16, 2026 at 20:56, 22:05 and 22:07 UTC. Each area has its own timestamp. The same attribution applies to the three extra districts, places, shop fronts and street controls. Additional geometry comes from the OSM map API for the Church Office Building and [Salt Lake Temple](https://www.openstreetmap.org/relation/15568838).
- The [City Creek East block survey](../../docs/blocks/README.md) uses the December 16, 2026 [OSM map extract](https://www.openstreetmap.org/#map=19/40.76826/-111.88962), the same ODbL terms and the two USGS tiles 12TVL2413 and 12TVL2513. The building keys, access lines, fixtures and tree positions retain [OpenStreetMap attribution](https://www.openstreetmap.org/copyright).
- The [Regent Street survey](../../docs/blocks/regent/survey.md) pairs [mapped footprints and street objects](https://www.openstreetmap.org/#map=18/40.7661/-111.8897) with curb-relative lidar samples. The original geometry refers to the architectural and street photographs linked in the survey.
- **U.S. Geological Survey, The National Map, 3D Elevation Program**. [Terrain](terrain.bin) and [mountain shading](ranges.webp) use public-domain [one-third arc-second](https://data.usgs.gov/datacatalog/data/USGS%3A3a81321b-c153-416f-98b7-cc8e5f0e17c3) and [one arc-second](https://data.usgs.gov/datacatalog/data/USGS%3A35f9c4d4-b113-4c8d-8691-47c428c29a5b) DEMs. The detailed tile is n41w112. Neighboring tiles n41w113, n42w112 and n42w113 extend the skyline.
- **USGS lidar, Salt Lake County**. Building height estimates use the [UT_2023SaltLakeCo_C24 survey](https://thor-f5.er.usgs.gov/ngtoc/metadata/waf/elevation/lidar_point_cloud/laz/UT_2023_SaltLakeCo_1_C24/USGS_LPC_UT_2023SaltLakeCo_C24_12TVL2413.xml), collected October 7 to November 5, 2023 and published December 2, 2025. Tiles 12TVL2413, 2414, 2415, 2513, 2514 and 2515 cover six square kilometers. Each tile ID starts with 12TVL.
- **USDA Farm Production and Conservation, National Agriculture Imagery Program**. [Valley imagery](valley.jpg) uses the [USDA NAIP service](https://apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer). Its 90 overlapping primary tiles were captured from June 23 through August 30, 2024. The near-field [aerial image](../ortho.webp) uses the latest mosaic available on the retrieval date. [USDA publishes its orthophotography in the public domain](https://www.fpacbc.usda.gov/geospatial-services/customer-services).
- The six spires use [published Salt Lake Temple dimensions](https://newsroom.churchofjesuschrist.org/additional-resources/background-on-the-salt-lake-temple) as a visual reference. The spire geometry, building materials and street furniture are original approximations.

## Rebuild

The game reads the generated files directly. With [uv](https://docs.astral.sh/uv/), curl and [cwebp](https://developers.google.com/speed/webp/docs/cwebp) installed, these commands refresh the data from the repository root.

```sh
uv run scripts/geo.py
sh scripts/orthophoto.sh
uv run scripts/neighborhoods.py
python3 scripts/places.py
for area in sugar millcreek holladay; do python3 scripts/places.py "$area"; done
uv run scripts/shopfronts.py
uv run scripts/blocks.py
```

A first run downloads roughly 1.1 GB of elevation rasters and lidar point clouds plus map features and compressed imagery. It can take several minutes. Sources are cached under `.local/geo`. Set `SLC_CACHE` to a fresh directory to query current data again. Remote datasets change over time. Keep the committed files to reproduce this specific snapshot.

Use `uv run scripts/geo.py terrain` for elevation, hillshade and the valley photo. Use `uv run scripts/geo.py map` for city features, street paint, estimated heights and contact shadows. The optional `--no-lidar` argument skips the six large point clouds for faster iteration.

## Coordinates and file layout

The origin is the Capitol dome at 40.77743235° N, 111.88821725° W. X increases east, Y up, and Z south. One world unit is one meter. Local scale uses 84,417.566 meters per degree of longitude and 111,049.61 per degree of latitude. This approximation becomes less accurate toward the distant horizon.

- `terrain.bin` begins with two little-endian uint16 axis lengths, then float32 X and Z axes and a row-major int16 elevation grid in decimeters relative to the Capitol. The central grid spans X −2,304 to 5,376 and Z −1,792 to 4,352 with a 16 m interval. Sample spacing increases outside that area. The detailed campus is flattened and its boundary blends into smoothed USGS elevation.
- `slc.json` uses integer decimeters. Each building is an array of height, story count, facade class, then alternating X and Z coordinates for its outline. A zero height or floor count means unknown. The zero-based indices in `lidarBuildings` flag heights inferred from the USGS survey. Other positive heights come from OSM. A feature can represent one component of a larger building.
- `roads` stores flattened X and Z polylines. The matching `roadNames` and `roadRadii` arrays carry labels and approximate half-widths in meters. A negative radius identifies one-way travel along the line. `trees` holds surveyed or mapped OSM tree locations. `streetTrees` and `lamps` are inferred placements. Lamp entries contain X, Z, then a horizontal unit direction scaled by 100.
- `streets.png` stores distance fields in RGB for pavement edges, the two-way centerline and intersection setbacks. `shadows.webp` adds soft ground contact beneath buildings and trees. Both cover the central grid. `valley.jpg` covers 49.152 km square around the origin at 24 m per texel. `ranges.webp` covers 73.728 km square and encodes an illustrative land-cover tint and hillshade derived from the DEM.

Sugar House and Millcreek each use a 3,200 × 2,560 m grid. Holladay uses 5,280 × 4,224 m. Each `fronts.json` record contains the business name, X, Z, outward X/Z normal and width in meters. The shopfront baker fits exterior walls near public points of interest and rejects obstructed placements. Missing matches, shared spaces and changing tenants limit accuracy.

## Downtown and City Creek Center

Four additional OpenStreetMap API extracts cover longitude −111.900 to −111.877 and latitude 40.748 to 40.780. The baker uses selected building relations and 352 mapped parts of 87 structures for details such as stepped towers. In `slc.json`, `buildingParts` lists building indices. The optional `partBases` and `wallColors` tables give the base height in meters and facade color by index. Each entry in `shops` records a mapped name, X and Z in meters, and a floor index defaulting to zero.

The coordinates embedded in [the mall model](../../src/city/creek.ts) also derive from OpenStreetMap contributors under ODbL 1.0, including the [Main Street crossing](https://www.openstreetmap.org/way/425370854), [tracks](https://www.openstreetmap.org/way/106345198) and [platform](https://www.openstreetmap.org/way/254605316). The [merchant manual](https://mallmaverick.imgix.net/web/property_managers/1/properties/709/all/20250625211837/CCC_Merchant_Manual_June_2025.pdf#page=39) and [roof project profile](https://www.tnemec.com/documents/1351/PP_City_Creek_Center_Profile.pdf) informed the original canopy and storefront design.

The center has playable outdoor passages, a simplified food court and a raised crossing. The ramps, bridge elevation, creek, store displays and sign placements are game approximations. Upper galleries are scenery. Stores have no playable interiors. Mapped tenant names can be out of date. Rebuilding the database refreshes shop nodes but leaves the hand-modeled paths and crossing in place.

## Mount Olympus

The Holladay district covers the approach along 4500 South, 4430 South and Wasatch Boulevard. The [parking aisle](https://www.openstreetmap.org/way/867872699), [trailhead](https://www.openstreetmap.org/node/706861963), [first trail spur](https://www.openstreetmap.org/way/1139097484) and [Pete’s Rock](https://www.openstreetmap.org/way/1279087980) come from OpenStreetMap. The steps, rocks, sign and planting are approximations. [Visit Utah](https://www.visitutah.com/places-to-go/cities-and-towns/salt-lake-city/trails/mount-olympus) identifies the trailhead on Wasatch Boulevard. [Utah.com](https://www.olympics.utah.com/destinations/cities-towns/salt-lake-city/hiking/mount-olympus-utah/) gives the approximate summit coordinates used to check the elevation mesh.

The game samples the USGS terrain at 16 m across the district and preserves the ridge beyond the street coverage at 32 m intervals. A 4 m mesh blends the east-side pavement into that slope. It interpolates the road profile and adds no new survey information. [The additional USDA NAIP image](holladay/olympus.webp) covers 4,096 m square at 2 m per texel and only loads in Holladay. Hills can obscure the summit close to the trailhead. The summit is outside the playable rectangle.

## Delta Center

The [arena exterior](../../src/city/delta.ts) follows the diagonally oriented outline of [OSM way 23335190](https://www.openstreetmap.org/way/23335190). The Northeast plaza canopy, front wall and roof heights were estimated from first returns in USGS lidar tile 12TVL2413. The game moves the front collision boundary inward from the mapped overhang so visitors can walk under the canopy to the main doors.

Visual references include Wikimedia Commons photographs of the [plaza and roof](https://commons.wikimedia.org/wiki/File:Delta_Center_with_Arena_Station.jpg), [entrance glazing](https://commons.wikimedia.org/wiki/File:Delta_Ctr_4970.jpg), [west end](https://commons.wikimedia.org/wiki/File:Delta_Center_2023.jpg) and [earlier plaza layout](https://commons.wikimedia.org/wiki/File:Salt_Lake_City_-_Vivint_arena.jpg). The model uses original geometry and materials. No reference photographs are distributed. The letters, banners, displays and plaza ornament are original game designs. The model depicts the existing northeast entrance. [Visit Salt Lake describes the planned entrance changes](https://www.visitsaltlake.com/articles/post/delta-center-salt-lake-citys-home-for-the-jazz-and-mammoth/).

[Door 5](https://www.deltacenter.com/arena-policies-faq/) is the northeast entrance. The [arena description](https://www.deltacenter.com/about-us/) places the team store inside the entrance. The walk-in atrium, displays and ticket lanes are an original playable interpretation. They omit most interior spaces and use estimated dimensions.

Across 400 West, [relation 19669121](https://www.openstreetmap.org/relation/19669121) locates the former Union Pacific Depot. The [Historic American Buildings Survey](https://tile.loc.gov/storage-services/master/pnp/habshaer/ut/ut0000/ut0058/data/ut0058data.pdf) describes its sandstone, red brick, three large arched windows, twin towers and roof. [Salt Lake City's project profile](https://rda.slc.gov/wp-content/uploads/2023/09/Asher-Adams-Project-Profile.pdf) documents the eight-story hotel addition. See also [Asher Adams](https://www.marriott.com/en-us/hotels/slcau-asher-adams-autograph-collection/overview/) and [The Gateway](https://atthegateway.com/directory/dining/flemings-prime-steakhouse/). The storefront sizes and street anchors are approximate and businesses can change.

The southwest garage uses the 188 ft 10 in by 122 ft 7 in footprint dimensions and seven stories in [the city's design packet](https://www.slcdocs.com/Planning/Online%20Open%20Houses/2025/PLNPCM2025-00619/Delta%20Center%20Parking%20Structure%20Final%20MDA%20Packet.pdf#page=19). The setbacks, exterior screen and bridge are illustrative. This is an exterior model based on the design. Final as-built details remain unverified.

## Accuracy

Road paint, sidewalks, street widths, gables, facade details, heights without survey or OSM coverage, and supplemental greenery are procedural. The baker filters very small structures, simplifies outlines and uses selected road classes. Most complex multipolygons, internal courtyards, bridges, tunnels and stacked roads are omitted or simplified. Collision uses simplified footprint polygons and narrow rectangular sections in City Creek Center.

The lidar pass estimates heights from the 58th percentile of the one-meter surface above nearby classified ground, inside a slightly inset footprint. It rejects small samples and implausible values. Tree cover, later construction, steep lots and registration differences can still produce errors. These assets are intended for game rendering.

## Downtown rail

[network.json](../../src/city/network.json) contains the directed track
polylines and station centers, © OpenStreetMap contributors, ODbL 1.0.
The keys in `ways` are OpenStreetMap way IDs. The December 16, 2026 extract
uses the same projection as the streets in meters, rounded to 0.1 m.
Coordinates are clipped outside the playable district. Each service lists
its ordered way IDs and station names. Station centers are projected onto
the corresponding track for each direction.

We checked all six regular patterns against the [UTA schedule feed](https://gtfsfeed.rideuta.com/GTFS.zip),
version 2026 DEC_20261208, effective December 6, 2026 through April 10, 2027.
The 62 in-bounds calls match in sequence across both directions. Median
distances from published route samples to the game rails vary from 1.3 to
3.7 m by direction. The largest sampled difference is 22.6 m. These are
comparisons between maps, not a survey. Verify a new feed from the repo root
with `python3 scripts/check_rail.py /path/to/GTFS.zip`.

- [Blue 701](https://www.rideuta.com/Rider-Tools/Schedules-and-Maps/701-Blue-Line)
  branches to Planetarium, Old Greektown and Salt Lake Central.
- [Green 704](https://www.rideuta.com/Rider-Tools/Schedules-and-Maps/704-Green-Line)
  branches to North Temple Bridge/Guadalupe toward the airport.
- [Red 703](https://www.rideuta.com/Rider-Tools/Schedules-and-Maps/703-Red-Line)
  turns east toward Library, Trolley, 900 East, Stadium and the University Medical Center.

This is a downtown simulation. The service interval, dwell times, vehicles
and most station detail are approximate. Trips cycle at the ends of modeled
tracks. Real-time locations, service exceptions and boarding are outside
this build.
