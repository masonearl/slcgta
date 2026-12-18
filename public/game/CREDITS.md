# Driver model

`driver.glb` is a custom adult character made with [Ara 3D Gen](https://github.com/TuriaArt/3d-gen-TU/tree/3d78dcad462feeeb64db7fe667a7c34105a10a45)
and the [MakeHuman core dataset](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482).
The MakeHuman team released the [system assets](https://static.makehumancommunity.org/assets/assetpacks/)
under [CC0 1.0](https://static.makehumancommunity.org/about/license.html). See also the
[generator's asset license](https://github.com/TuriaArt/3d-gen-TU/blob/3d78dcad462feeeb64db7fe667a7c34105a10a45/scripts/ASSETS_LICENSE.txt).
Credit to Data Collection AB, Joel Palmius, Jonas Hauquier and the MakeHuman community.

To rebuild the player, follow the [character export steps](../../scripts/people/README.md)
with the `Driver` argument to both scripts. The generator uses `driver.params.json`
and exports the embedded game rig with face joints, no root
motion and the Idle, Walk, Run, Jump and Drive car clips. The web asset uses
glTF Transform to prune, deduplicate and resample, with WebP textures at up to
1024 px (quality 91) and medium Meshopt compression.

The avatar uses the game's own movement, jumping and driving logic. Procedural
geometry serves as the fallback while the character loads or if loading fails.

## Street cast

The seven adults under `people/` use the same pinned generator and CC0 dataset.
[Character settings and export tools](../../scripts/people/README.md) include
the custom faces, fitted walk cycles, and the extra joints used for glances,
blinks and eyebrow movement. We draw the clothing graphics in Three.js.
