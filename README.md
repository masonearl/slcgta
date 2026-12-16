# SLC GTA

[Play on slcgta.dev](https://slcgta.dev) · [Contribute](CONTRIBUTING.md) · [Data and credits](SOURCES.md)

Explore Salt Lake City in an original Three.js sandbox. Begin on State Street facing
the Utah State Capitol. Climb out of the coupe, walk the memorial paths, or take
the drone up to see how the valley fits together. Open the map to compare the streets
with aerial photography, set a waypoint, or jump to another part of the city.

This is a first playable district. The driving area spans roughly 4.2 × 4.7 km.
The Capitol has a custom exterior. Surrounding buildings use geographic outlines,
lidar-derived, estimated or tagged heights and procedural façades. Terrain is sampled and the
Capitol terrace is leveled for gameplay. Traffic uses arcade collision physics. Most interiors,
multiplayer and the rest of the metro area remain future work.

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move, steer or reverse | WASD or arrows |
| Look around, zoom, recenter | Drag, scroll, C |
| Leave or enter the car | F near the car |
| Handbrake or jump | Space |
| Fly, return | V |
| Rise, descend, move faster | E, Q, Shift |
| Map, search, fast travel and waypoints | M |
| Toggle building and shop names | B |
| Headlights, horn, sound | L, H, N |
| Cycle light, hide interface | T, P |
| Respawn, settings | R, Escape |

Xbox and PlayStation controllers use the browser's standard Gamepad mapping.
Press a button to connect. Use RT/R2 for gas, LT/L2 for brake or reverse,
the left stick to steer, the right stick to look, Y/triangle to enter or
leave, A/cross to run, X/square to jump and RB/R1 to brake. Use the D-pad
up for the drone, down to reset, Menu/Options to pause and View/Create for
the map. The browser and OS must recognize the controller.

Touch devices have a virtual stick and context-sensitive buttons. Double-tap
the view to restore the interface after entering photo mode.

## Develop

Use a recent Node 22 release and a browser with hardware-accelerated WebGL 2.

```sh
npm ci
npm run dev
```

Production output is static in `dist/`. All map data, scripts and fonts ship
with the game. You can serve the build with any static HTTPS server at the origin root.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

To use a local Chrome installation, set `SLC_BROWSER=chrome`. Set `SLC_TEST_URL`
to check an already deployed instance. The browser tests drive the vehicle,
switch modes, place a waypoint and use emulated touch controls.

## Structure

- `src/main.ts` assembles the scene, lighting, input and animation loop.
- `src/capitol.ts` and `src/grounds.ts` contain the custom landmark.
- `src/city/` renders the surrounding elevation mesh, streets and buildings.
- `src/game/` supplies the animated avatar, vehicle, traffic and collisions.
- `src/map.ts` projects world coordinates into the minimap and city map.
- `scripts/geo.py` is the offline data pipeline. Normal builds use the included assets.

MIT applies to the original code. The geographic data and third-party assets
retain their own terms. This is an independent project, unaffiliated with
Rockstar Games, the State of Utah or Salt Lake City.
