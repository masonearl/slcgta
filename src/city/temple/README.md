# Salt Lake Temple

[East approach](https://slcgta.dev/?view=templeeast) · [West approach](https://slcgta.dev/?view=templewest) · [North side](https://slcgta.dev/?view=templenorth) · [South side](https://slcgta.dev/?view=templesouth) · [Southeast stairs](https://slcgta.dev/?view=templedoor)

This is a procedural exterior model for the central district. The 2026 visual references show the renovated exterior with the main towers exposed. Temporary construction activity, the adjoining new pavilions and the real interior are omitted. The [Star Vault](https://slcgta.dev/?view=stars) is an original fantasy puzzle in a separate scene. Paths and paving immediately around the Temple are approximate.

## Sources checked December 16, 2026

- The [OpenStreetMap exterior](https://www.openstreetmap.org/relation/15568838) provides the ground outline, end projections and entry recesses. The coordinate data are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The outline spans X −340.0 to −284.0 m and Z 759.1 to 795.5 m in the [city coordinate system](../../../public/geo/README.md).
- James E. Talmage's [*The House of the Lord*](https://www.gutenberg.org/files/45149/old/45149-h/45149-h.htm#chVII), chapter VII, pages 173–180, describes the completed structure. The model uses 210 ft and 204 ft for the eastern and western central towers, an approximately 8 ft roof rise, nine pilasters on each long elevation, capped corner turrets and four flights of sixteen steps. The roughly 12½ ft figure over the eastern tower is an original, simplified gilded silhouette.
- The historical [east elevation](https://commons.wikimedia.org/wiki/File:East_Elevation_of_the_Temple.jpg) and [south elevation](https://commons.wikimedia.org/wiki/File:South_Elevation_of_the_Temple.jpg) informed window spacing, relative tower heights, water tables, arches and crenellations. The drawings also show earlier design choices. We used the built form for the tower tops.
- [Utah Geological Survey, stop 5](https://geology.utah.gov/popular/rocks-minerals/building-stones-of-downtown-salt-lake-city/stop-5/) and the [BYU Studies discussion of the exterior](https://byustudies.byu.edu/article/exterior-symbolism-of-the-salt-lake-temple-reflecting-the-faith-that-called-the-place-into-being) informed the granite finish, carved reliefs and seven stars on the west tower.
- The Church's 2026 [March update](https://newsroom.churchofjesuschrist.org/article/temple-square-renovation-update-march-2026), [May roof photographs](https://newsroom.churchofjesuschrist.org/article/temple-square-renovation-update-may-2026) and [September views of Temple Square](https://newsroom.churchofjesuschrist.org/article/temple-square-open-to-the-public-for-general-conference) informed the new copper standing seams, metal ridge, glass, stone colour, entrance treatment and exposed towers.

The code uses original geometry, lettering and generated texture noise. Reference photographs and scanned drawings are excluded. Mouldings, turrets, the orientation and count of individual carved symbols, panel lettering, window tracery, light levels, figure proportions and the widths of stairs and railings are approximations. The dedication panel uses abbreviated wording.

## How it fits the game

The [building loader](../buildings.ts) replaces the generic shape once, retains the original polygon for contact and registers the complete model as one object. [The model](index.ts) uses a shared material for two meshes. The renderer hides window tracery, small stone reliefs and roof seams beyond 258 m. [The surface shader](fabric.ts) uses local coordinates and deterministic noise. [The windows](windows.ts) and [towers](towers.ts) use the same coordinate frame.

The December 16 detail pass adds staggered joints on the standing-seam copper roof, carved moon phases with approximate ordering, and a second railing with collars and turned posts. Car impacts cannot remove the Temple or its collision footprint.

The ground contact at each flight comes from the local elevation grid. Both the treads and the walking height use that value and a common threshold. The west doorway is set farther back than the east one. Downhill entry from the side cannot jump to a landing more than 47 cm above the previous foot height.

Run `node --test tests/temple.test.mjs` from the project root. The tests build the current mapped polygon, check six distinct tower tops and finite mesh attributes, project both high finials from all four street cameras and walk up and down each staircase using the game controls.
