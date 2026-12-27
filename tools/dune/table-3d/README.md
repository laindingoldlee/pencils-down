# Dune Imperium 3D table

From Dune setup choose **Separate manual table · Local play**. The board opens in a separate tab. It runs on one device for two to four players with Classic, Rise of Ix, Immortality or both expansions. Hands are visible on the shared screen. Permissions, special effects, alliances, combat resolution and scoring still require player input. The [online room and bot practice game](../../../games/dune/README.md) have their own turn controls, tutorial and rules engine.

## At the manual table

Drag to move around the board. Scroll or pinch to zoom in on a piece. Choose **B** for the board, **F** for the whole table from above or **S** for the angled view. **H** and **M** bring the hand or market closer. Press **Home** to refit the current view.

Use **D** to plan a deployment. Adjust the count with **+** and **−** and check the battlefield before you confirm. **Esc** cancels a preview. **Ctrl+Z** or **Cmd+Z** undoes the previous move. **?** opens the guide.

## Blender files

- [Dune-Pieces.blend](blender/Dune-Pieces.blend) contains the component library and an Arrakeen demonstration scene. Switch scenes in the top bar. The image textures are packed.
- [Dune-Pieces.glb](blender/Dune-Pieces.glb) contains 200 named component instances with materials and inventory IDs. The board, lights, display surface and demonstration pieces are excluded.
- [inventory.json](blender/inventory.json) maps each object to the three-box inventory. Each mesh has a base-centred origin. Measurements are approximate. The painted wood profiles, token graphics and finishes are interpretations of the supplied reference photos and card art.
- [pieces.json](blender/pieces.json) contains the lighter meshes consumed by the browser scene. Meshes are Y-up, with position in centimetres and fixed-point positions and normals divided by 10,000. The scene uses its own piece scales and player colours for readability. Counter types without an active placement in local play remain available in the Blender library.

## Build and test

The server uses `standalone.cjs` to serve the same single-file page at `/games/dune/table-3d.html`. The page runs offline once downloaded. This directory includes all required textures and card data.

With Node.js 24, from this directory run

```sh
npm install
npm start
npm test
```

Open `Dune-Table-3D.html` in a WebGL 2 browser. Browser tests run with `npm run browser` using Playwright Chromium or an executable given in `CHROMIUM_PATH`. The game-state tests cover ten rounds in each of 12 seat and board combinations.

## Rebuild the artwork

- `npm run pieces` uses Blender 4.3 on PATH to regenerate the Blender and GLB files, web meshes, inventory and two Cycles renders. Run `npm start` afterwards to rebuild the offline page.
- `npm run rebuild` regenerates the four high-resolution boards, 81 transparent PNGs and self-contained SVG symbols, tagged indexes and offline page. Use Lato and Liberation Serif to reproduce the text.
- `art/card/sources.json` maps each printed symbol to the source region in pixels. `catalog.json` lists names and sets. `press.cjs` defines the masking paths and vector artwork. `panels.cjs` and `tracks.cjs` draw the integrated board configurations.
- `npm run assets -- "/path/to/extracted-v3-pack"` optionally restores missing files from the v3 archive. The importer checks the original hashes before copying. It refuses to overwrite edited artwork.
