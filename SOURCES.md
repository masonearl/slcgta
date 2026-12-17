# World data and credits

## Coordinates and accuracy

The scene origin is the center of the Capitol at 40.77743235° N, 111.88821725° W.
Positive X is east, Y is up, Z is south. World units are meters. The local
equirectangular approximation uses 84,417.566 m per longitude degree and
111,049.61 m per latitude degree. Use the published coordinates for visualization
only. The model includes reconstructed, sampled and artistic details.

## Geography

- Street centerlines, building outlines, tree points and path positions come
  from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
  via [Overpass](https://overpass-api.de/) and the OSM API. The first snapshot
  was collected on 2026-12-16. The processed OSM database in
  [public/geo/slc.json](public/geo/slc.json) and derived street dataset
  [public/geo/streets.png](public/geo/streets.png) are offered under the
  [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  See [the conversion script](scripts/geo.py) for the source query, filtering
  and transformations. Mapped path coordinates embedded in the grounds
  renderer have the same attribution.
- Elevations and relief shading use [USGS 3DEP](https://www.usgs.gov/3d-elevation-program)
  via [The National Map](https://apps.nationalmap.gov/downloader/). Grid heights
  are relative to the Capitol, with the campus flattened and edges blended.
- [USDA NAIP](https://gis.utah.gov/products/sgid/aerial-photography/naip/)
  [public-domain aerial photography](https://www.fpacbc.usda.gov/geospatial-services/customer-services)
  comes from the [USDA image service](https://apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer).
  The 4,096 × 3,277 district image in `public/ortho.webp` spans X −2304 to 5376 and
  Z −1792 to 4352. Run `sh scripts/orthophoto.sh` to request the
  latest mosaic. The wider 2024 valley texture is a lower-resolution background.
  Source dates vary and some recent construction is absent in the photographs.

## State Capitol reference material

The landmark is original procedural geometry. Its outline, proportions and
ornament use historical and contemporary references. The source photos,
drawings and video are not distributed in this game.

- [Utah State Archives building plans](https://archives.utah.gov/research/digital/capitol-plans/),
  particularly the [south entrance](https://images.archives.utah.gov/digital/collection/p17010coll23/id/35),
  [west elevation](https://images.archives.utah.gov/digital/collection/p17010coll23/id/22),
  [revised dome](https://images.archives.utah.gov/digital/collection/p17010coll23/id/23)
  and [drum details](https://images.archives.utah.gov/digital/collection/p17010coll23/id/84).
- [1917 elevation photo](https://images.archives.utah.gov/digital/collection/p17010coll19/id/12),
  [2025 approach](https://commons.wikimedia.org/wiki/File:2025-05-27-201805_USA_Utah_Salt_Lake_City_1357.5.jpg),
  [Pexels aerial video by Michael](https://www.pexels.com/video/aerial-view-of-utah-state-capitol-building-34668546/),
  [official grounds map](https://utahstatecapitol.utah.gov/wp-content/uploads/Grounds-Map-5.2025.pdf)
  and [Capitol tour materials](https://utahstatecapitol.utah.gov/wp-content/uploads/Tour-Flash-Cards-for-Web-2026.pptx.pdf).
- The walkable main staircase uses simplified flights and a five-foot landing.
  The façade uses 14-foot bays. Sculptures, plants, window finishes, color,
  garden elevations and lighting are visual approximations.

## Artwork and libraries

[Cloud Layers](https://polyhaven.com/a/cloud_layers) from Poly Haven, CC0,
provides the sky and specular lighting, converted to WebP. The sky is illustrative.
Three.js, Lucide, Barlow, Barlow Condensed and IBM Plex Mono have their
respective notices in [public/licenses](public/licenses). All original game
code is offered under [MIT](LICENSE).

## Additional layers

- [Geographic data notes](public/geo/README.md) cover the USGS lidar measurements,
  transformations, sampling and data refresh. Original OpenStreetMap data and
  the derived [place index](public/geo/places.json), [intersection controls](src/city/streetscape/controls.json)
  and baked shadow masks are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  Run `python3 scripts/places.py` after the map bake. See [the intersection importer](src/city/streetscape/extract.py).
- The [municipal street grid](https://www.slc.gov/Finance/business-licensing/application-process/business-licensing-directions/)
  starts at South Temple and Main. The game retains the irregularities of the
  mapped centerlines. Only selected intersections have detailed signals.
- [City Creek Center](https://shopcitycreekcenter.com/) was checked for
  dining names in December 2026. A directory match confirms a name in the
  center's listings. Locations are from OSM and sometimes adjusted to reach
  an exterior shop sign. Names and hours may change. Listings are illustrative
  and do not imply endorsement or participation by any business.
- [Asphalt 04](https://polyhaven.com/a/asphalt_04) by Poly Haven is a CC0 road
  surface texture, converted to WebP. See [driver credits](public/game/CREDITS.md)
  for the original rigged avatar and its CC0 data sources.

## Mount Olympus approach

See [the Holladay data notes](public/geo/README.md#mount-olympus) for the source
of the trailhead, parking loop, terrain and two-meter USDA mosaic. The lots,
listed roads and trailhead are covered by the OpenStreetMap attribution above.

## Delta Center and sport exhibitions

See the [arena data notes](public/geo/README.md#delta-center) for the
exterior footprint, lidar, atrium, Asher Adams hotel and garage references. The
[venue](https://www.deltacenter.com/contact/) is on West South Temple.
The court and rink use dimensions from
[NBA Rule 1](https://official.nba.com/rule-no-1-court-dimensions-equipment/)
and the [NHL rulebook](https://media.nhl.com/site/asset/public/ext/2025-26/2025-26Rules.pdf#page=5).
The seating bowl, scoreboards, lighting, jerseys, geometric graphics,
spectators and animated exhibitions are original approximations.
Team and venue names identify the location and sport. The project is
independent and unaffiliated with the teams or leagues.


## City landmarks and public businesses

- The [Eagle Gate history](https://utahhistoricalmarkers.org/c/slc/the-eagle-gate-monument/) and [OSM location](https://www.openstreetmap.org/node/376253778) inform the original gateway above State Street.
- [SGH](https://www.sgh.com/project/astra-tower/) and [Thornton Tomasetti](https://www.thorntontomasetti.com/project/astra-tower) document Astra Tower. The [footprint](https://www.openstreetmap.org/way/995054717) and parts inform the tower, terrace and parking podium.
- [Safdie Architects](https://www.safdiearchitects.com/projects/salt-lake-city-public-library) and [the library](https://about.slcpl.org/main-library) informed the curving library wall. The [City and County Building structural survey](https://seau.org/images/meeting/030221/local_showcase_citycounty2021.pdf#page=4) and [Utah Geological Survey](https://ugspub.nr.utah.gov/publications/public_information/pi-60.pdf#page=25) informed the clock tower.
- The [University of Utah model notes](src/city/utah/README.md) describe Rice-Eccles Stadium and campus landmarks. See the city’s [Liberty Park guide](https://www.slc.gov/parks/parks-division/liberty-park/) for the park. The [Sugar House monument](https://publicart.slc.gov/art/sugarhouse-pioneer-monument-61/) sits about 1.9 m south of the mapped point for clearance.
- [Tulie Bakery](https://tuliebakery.com/) is the reference for the 863 East 700 South menu sample. Prices were checked on December 16, 2026. The interior and counters are illustrative. Business signs use plain text with inferred styles and positions. Actual storefronts and menus may differ.
- The additional district data, Liberty Park paths, building coordinates, storefront fits and street signs are derived from © OpenStreetMap contributors under ODbL 1.0. See the [geographic notes](public/geo/README.md).

- [Fisher Brewing's expansion drawings](https://www.slcdocs.com/Planning/AdminHearings/2021/Final%20Staff%20Report_%20Fisher%20Brewery%20Expansion.pdf) and the [city redevelopment report](https://rda.slc.gov/wp-content/uploads/2023/12/SLC-RDA-Digital-Annual-Report-Site.pdf#page=13) inform the 800 South frontage. The east bays follow the proposed elevations. Tables, lighting and equipment are estimates.
- The [Bennett survey](docs/blocks/bennett/survey.md) covers Beer Bar, Bar-X and the rest of that perimeter. See the [street block register](docs/blocks/README.md) for source lists, driving views and open questions.
- The [Salt Lake Temple model notes](src/city/temple/README.md) document the tower geometry, staircases and exterior references.
