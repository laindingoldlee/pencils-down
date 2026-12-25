# Dune Imperium 3D table · v3

This separate WebGL 2 preview supports local play for two to four people. Switch between Classic, Rise of Ix, Immortality and both expansions. Each setup uses a single board texture with its own action spaces and Research Station. The table tracks pieces, turns, hands and decks. The player at the table handles card permissions, special effects, combat resolution, alliances and scoring.

The preview runs offline. It shares a screen and stores a save per configuration in the browser when storage is available. The [multiplayer practice game](../../../games/dune.md) has its own server, draft and lobby.

## Check the game state

From this directory, run `node test-state.cjs` with Node.js 24. This checks all 12 seat and board combinations for ten rounds each. The test uses the card metadata and board regions in `original/` and can run without artwork or installed dependencies.

## Build the local table

Extract your copy of `Dune-Print-Assets-v3.zip` in a separate directory. Use the folder containing `art/`, `build/` and `pack/` in the second command.

```sh
npm install
npm run assets -- "/path/to/Dune-Print-Assets-v3"
npm start
npm test
```

Open the resulting `Dune-Table-3D.html` in a WebGL 2 browser. The importer checks the files against `asset-hashes.json` before writing any files. It leaves the archive's older scripts alone. The restored artwork, generated exports and standalone HTML stay local by default.

To check the browser interactions, install Playwright Chromium with `npx playwright install chromium` or set `CHROMIUM_PATH` to an existing Chromium executable, then run `npm run browser`.

## Rebuild artwork

Use `npm run rebuild` after importing the v3 assets to generate all four high-resolution boards, the 81 transparent PNGs and self-contained SVGs, their tagged indexes and the standalone table. Use Lato and Liberation Serif for matching text metrics.

- `catalog.json` lists the symbol IDs, sets and categories. `press.cjs` defines the printed masks, numbers and vector shapes.
- `art/card/sources.json` records the original card windows in pixels. Each rectangle is given as left, top, width and height.
- `panels.cjs` and `tracks.cjs` render the boards. `check.cjs` checks image hashes and the positions of the interactive regions.
- `game/` contains the renderer, 3D scene, controls, table interface and local game state. `bundle.cjs` assembles the offline HTML with the local card catalog, board textures and symbols.
