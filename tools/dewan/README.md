# Dewan · 3D component study

An unofficial visual prototype for Pencils Down. This directory is independent of the lobby, server and game registry. The study covers four painted wooden camp profiles, two seven-space territory boards, a stackable berry and a double-sided story tile. Measurements, icon placement and profiles are estimates from tabletop references. The territory reverses are plain board. This is an art review set. It has no rules engine.

## Quick review

Open [Dewan-Study.glb](Dewan-Study.glb) in Blender or another glTF viewer. It contains eight meshes, with one example of each piece. The study in Git uses the line-art reverse on both sides of the story tile. The optional photographic face stays local. No photos or rulebook scans are bundled.

Run the following commands from this folder to use the offline viewer with just Node.js 22 or newer.

```sh
node check.cjs Dewan-Study.glb
node pack.cjs build Dewan-Study.glb
```

Open `build/Dewan-Viewer.html` in a WebGL 2 browser. Drag to orbit and use the wheel or pinch to zoom. Choose Story tile to see its flip control. Reset restores the current view. The viewer runs entirely from its embedded GLB.

## Rebuild the models

Install Blender 4.3.2 and put the Blender executable on PATH. Install the drawing dependency locally and generate the print maps.

```sh
npm install
npm run print
```

To add an illustration, supply a portrait 5:6 PNG as `build/miner.png`. To reproduce the reference projection, the optional command below expects the matching 1536 × 2048 front-facing photo of the 8-point miner tile. The UV corners are specific to that shot. Leave this step out for the line-art version.

```sh
blender -b --factory-startup --python-exit-code 1 -P project.py -- build /path/to/miner-photo.webp
```

Build the scene, verify all the evaluated meshes and assemble the viewer.

```sh
blender -b --factory-startup --python-exit-code 1 -P build.py -- build export
blender -b build/Dewan.blend --python-exit-code 1 -P verify.py
npm test
node pack.cjs
```

Use `final` in place of `export` for Cycles renders, or `preview` for smaller draft renders only. Append camera names to select individual shots. The four timeline markers at frames 1, 11, 21 and 31 switch among Tabletop, Camp, Story and Territories. The batch renderer sets the framing for each output.

## Runtime conventions

- One Blender unit is a centimetre. The exported GLB uses metres, Y up, with an origin on the contact surface. Scene-only copies, lights, cameras and the walnut surface stay in Blender.
- Read `node.extras.dewan_id` for stable IDs. Use `camp-saffron`, `camp-coral`, `camp-teal`, `camp-plum`, `territory-start`, `territory-river`, `berry` and `story-miners`.
- Hex centres are 32 mm apart. The two territory pieces are each 1.95 mm thick. The berry is 1.75 mm thick. The story tile is 48 mm wide and 1.82 mm thick.
- The Blender scene keeps procedural paint, printed paper and fibre shaders. The GLB carries precise base colours, texture maps, clearcoat and roughness. The viewer adds grain in its shader.
- The eight master objects in the Blender file are marked as assets. The extra pieces in the scene are linked copies for showing the print and stacking.

Dewan was designed by Johannes Goupy and Yoann Levet and published by SPACE Cowboys. This study has no publisher affiliation.
