# Rebuilding the street cast

The production game serves prebuilt GLBs. Rebuilding them is optional. The
[asset credits](../../public/game/CREDITS.md) cover the CC0 MakeHuman inputs.
The [generator license](Ara-LICENSE.txt) accompanies the small export patch.
Run these commands from the game root with Node 22.18 or later, after
installing the game's dependencies. Start with a fresh, ignored build directory.
The generator downloads several hundred MB of data.

```sh
mkdir -p .local/cast/tools
git clone https://github.com/TuriaArt/3d-gen-TU.git .local/cast/ara
git -C .local/cast/ara checkout 3d78dcad462feeeb64db7fe667a7c34105a10a45
git -C .local/cast/ara apply --unidiff-zero "$PWD/scripts/people/rig.patch"
cp scripts/people/crowd.ts .local/cast/ara/scripts/
cp scripts/people/pack.mjs .local/cast/tools/
cd .local/cast/ara
npm ci
npm run setup-assets
node_modules/.bin/tsx scripts/crowd.ts
cd ..
npm install --prefix tools @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 meshoptimizer@1.3.0 sharp@0.35.6
node --experimental-strip-types tools/pack.mjs
cd ../..
node --test tests/people.test.mjs
```

Both scripts take optional case-sensitive character names. The first writes
the intermediate models in the parent of the generator checkout. The second
bakes the walk with the actual leg lengths, ankle heights and gait settings
and writes the compressed assets directly into `public/game/people/`.
The scene's `stride` value is metres per cycle. The runtime advances this
phase using each person's actual travel and keeps impact reactions separate.
All six additional face joints inherit the original MakeHuman weights.

When adding an adult, add a profile in `cast.json`, a walking style in
`pack.mjs`, and a corresponding slot in `src/game/pedestrians.ts`.
