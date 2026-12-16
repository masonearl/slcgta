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
  The 4,096 × 4,096 district image in `public/ortho.webp` spans X −2304 to 2304 and
  Z −1792 to 3328. The four source tiles (4011109 SE, 4011110 SW, 4011117 NE and
  4011118 NW) are dated 2024-07-07. Run `sh scripts/orthophoto.sh` to request the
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

## Delta Center and sport exhibitions

See the [arena data notes](public/geo/README.md#delta-center) for the
exterior footprint, lidar and architectural references. The
[venue](https://www.deltacenter.com/contact/) is on West South Temple.
The court and rink use dimensions from
[NBA Rule 1](https://official.nba.com/rule-no-1-court-dimensions-equipment/)
and the [NHL rulebook](https://media.nhl.com/site/asset/public/ext/2025-26/2025-26Rules.pdf#page=5).
The seating bowl, scoreboards, lighting, jerseys, geometric graphics,
spectators and animated exhibitions are original approximations.
Team and venue names identify the location and sport. The project is
independent and unaffiliated with the teams or leagues.
