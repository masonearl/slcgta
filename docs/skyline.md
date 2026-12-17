# Checking the Salt Lake City skyline

## Tower heights and the slope of downtown

[Astra Tower’s structural engineer](https://www.thorntontomasetti.com/project/astra-tower) gives its height as 450 ft (137.16 m). The [Church Office Building](https://www.thechurchnews.com/temples/2025/07/16/church-office-building-50-years-old/) is 420 ft (128.016 m). Each model measures from its own street entrance to its highest architectural surface. The models use original geometry based on those photographic references and the [city’s mapped building parts](../public/geo/README.md).

| Location | Local X, Z (m) | USGS ground (m) | Roof elevation (m) |
| --- | --- | ---: | ---: |
| Astra, 200 South | −30, 1367 | 1309.2 | ~1446.4 calculated |
| Church Office Building plaza | −97, 755 | 1325.7 | 1453.6 measured |

The ground figures are medians of valid 1 m cells in 11 × 11 m windows on the 2023 Salt Lake County lidar tiles 12TVL2513 and 12TVL2413. The Church Office Building roof sample is at (−97, 714). Astra was under construction during this survey, so its roof elevation uses the published height. The [elevation and lidar sources](../public/geo/README.md) describe the terrain and tile processing.

Astra stands 9.14 m taller above its entrance. The other site sits about 16 m uphill, putting its roof about 7 m higher above sea level. The terrain grid smooths the lidar ground difference by about half a metre. The model keeps this terrain and the surveyed footprints. Facade spacing, terrace furniture and materials remain approximate.

## Western horizon

The [Kennecott smelter stack](https://www.kennecott-groundbreakers.com/stories/kennecott-smelter-stack) has a 1,200 ft concrete shaft tapering from 124 ft to 40 ft across, plus a 15 ft projecting flue. The center of [OpenStreetMap way 33408468](https://www.openstreetmap.org/way/33408468) lies at 40.721614° N, 112.198089° W. This places the stack 26.88 km away, bearing 256.7° from the Capitol in the game projection. Local ground uses the USGS 3DEP elevation of 1322.1 m relative to the Capitol datum of 1381.7 m. Distant terrain is coarsely sampled, so the visible base can be partially buried.

At a 61° vertical field of view and 720 px frame height the full stack spans about 8.4 px from the Capitol. The shader gives the shaft a minimum 1.8 px stroke and scales its fog density to 40% to preserve contrast. Its position, height and occlusion still use ordinary world geometry.

## Reproduce the view

Run `node --test tests/skyline.test.mjs`. The westward University view places the camera 160 m above (3334, 1580), looking at a point 117 m above (0, 1100), at golden hour. In a 1200 × 720 frame with 56° vertical field of view, the stack tip falls near column 392. Astra spans 27.5 px vertically from ground to roof near column 553. The Church Office Building spans 24.6 px near column 671. Its roof appears about 2.5 px higher. A 13° view from the same position isolates the two towers.
