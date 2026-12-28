# Sunken Crown
Isometric horde-survival roguelike in the ringed Atlantis of Plato's Critias, in two halves.
- **The last day:** three acts of three runs, one act per ring, lead inward to Poseidon's temple. There Kallias, a mad genius inventor, hammers the bedrock with his Portion Engine. Every blow is an earthquake. You try to stop him, and fail.
- **Under the sea:** Atlantis has sunk, and the Engine is still running. Ten more runs lead back through the drowned rings to stop him before Greece is next.

Each class has three skills of its own: one from the start of every run, two offered at level-ups. Under the sea the skills change to suit the water: heat boils it, sound and collapsing bubbles take the place of lightning, and vents open where fire used to fall.

Between runs, a fountain court holds the seven classes, the upgrades, the chest of gear and the story so far.

## Download and play
Get the latest version from the [Releases page](https://github.com/tjcombs89-dotcom/sunken-crown/releases/latest). Both versions work offline.
- **Windows:** unzip `SunkenCrown-Windows.zip` and run `Sunken Crown.exe`. F11 toggles full screen. If Windows warns about an unknown publisher, choose "More info", then "Run anyway".
- **Android 7 or later:** open `SunkenCrown.apk` on the phone and allow the install when asked.

**Controls:** WASD or arrow keys to move, Space or Shift to dodge roll (nothing can hurt you while you tumble), Escape to pause. On a phone, use the stick and the round roll button. The hero attacks on their own.

## For developers
- Play locally: `npm start`, then open http://localhost:8080
- Test: `node test.mjs <out dir> <look|run|ui|ui2|ui3|mobile|lord|zoo|lowq|tour|perf|tris|phone|fx|pots|poison|nan> <district 0-19>` (needs Playwright; `run` has a bot play full runs and prints balance; `lord` fights each Lord to the end; `fx 0 storm,rime 1,1.3` pictures attacks at set times; `pots` checks every class can break pots; `poison` checks each poison rule; `run 3 engineer` plays one class; `nan` hunts invalid pixels; `phone 4 fx` prices the effects)

| File | Holds |
| --- | --- |
| `src/story.js` | Story scenes, endings, and what the hub says |
| `src/reef.js` | Coral, kelp, fish and the bell of air |
| `src/data.js` | Acts, districts, what is heard during runs, classes, traits, abilities, gear, foes: nearly all tuning |
| `src/combat.js` | Hero, horde, abilities, Lords, tremors, pickups, wave schedule |
| `src/skills.js` | The skills that belong to one class. Names, damage and underwater versions of every skill are in `data.js` |
| `src/plan.js` | Ground plan of the hub and each district: shores, canals, bridges, lawns, furniture |
| `src/city.js` | Quays, towers, gatehouses, ships, clouds and other architecture |
| `src/world.js` | Materials and shaders, level assembly, collision, pathfinding |
| `src/models.js` | Creature models and the GPU-animated instanced crowd |
| `src/device.js` | Phone or desktop path, remembered quality step, crash detection |
| `src/main.js` | Rendering, lighting, hub, levelling, gear, main loop |
| `src/ui.js`, `src/fx.js`, `src/audio.js`, `src/input.js` | Interface, effects, sound, controls |

## Graphics
- `src/form.js`: rounded and subdivided shapes, Perlin noise displacement with smooth normals, rocks, crystals.
- `src/grunge.js`: generated maps for stone, metal and fibre. Each texel holds a normal slope, grunge and roughness.
- `src/atmos.js`: shadows that soften with distance, ambient occlusion and lit volumetric fog. Phones skip the full-screen passes and get mist, contrast and grain inside the surface shaders.
- `main.js` holds the light levels, ACES exposure, bloom, closing grade and film grain.

## PC and Android apps
`TEST=1 ./build-apps.sh …` makes a test version with everything unlocked and test tools in the pause menu; it installs beside the real game and keeps its own save.

`./build-apps.sh <tools dir> <out dir>` bundles the game with its fonts and makes `SunkenCrown-Windows.zip` (Electron) and `SunkenCrown.apk` (WebView, Android 7 or later). Neither needs the network.
- Tools dir: `npm i esbuild resedit @fontsource/forum @fontsource/alegreya-sans`, plus `win.zip`, an Electron release for win32-x64.
- Ubuntu packages: `aapt apksigner zipalign dalvik-exchange libandroid-23-java`.
- `android/signing.keystore` is made on the first build and is not committed. Keep it: Android only accepts an update signed with the same key.
