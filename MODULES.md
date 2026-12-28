# Working on one game

For a new 3D board game, start with the [Lantern Table workflow](rooms/lantern-bay/TABLETOP.md). It includes the shared Godot room, a game generator and an optional browser example.

Use the branch and folder with the same name. For example, work on Dune in `game/dune` under [games/dune](games/dune). Start with the latest `main`, bring any newer changes from `main` into your game branch, and keep the pull request focused on that game. If another change has merged in the meantime, sync and rerun the tests before merging. Avoid force pushing a shared branch.

## Test a single game

Run these from the repository root with Node 18 or newer.

```sh
npm ci
npm test -- dune
GAME_MODULES=dune npm start
```

On PowerShell, set `$env:GAME_MODULES = "dune"` before `npm start`. Use `Remove-Item Env:GAME_MODULES` to restore the full lobby. The filter accepts comma-separated folder names. Leave it unset on the shared site. Use `npm test -- splendor splendor-3d` to test both presentations and `npm test` for all installed games, room transitions and voice.

For an optional browser check, install Playwright locally and run `node tools/check-modules.cjs` with Chromium available. Set `CHROMIUM_PATH` if needed. It starts a loopback server, opens the lobby, visits each game and simulates a client import failure. The deliberate error in the console is expected.

Run `node tools/check-foyer.cjs` separately for the 3D lobby. It checks keyboard selection, duplicate characters, a full room, seat labels at phone and desktop sizes and the two Splendor presentations. Pass a directory as the first argument to save local screenshots.

## Active library

The default server discovers Dune, Dewan, The Fifth Element, Splendor, 出包魔法師 and FATE. One Splendor entry offers both presentations. See [the archive](archive/README.md) for the preserved games and how to opt into them. New folders are discovered automatically.

## What belongs in a game folder

- `game.js` is a CommonJS module that declares the stable ID, title, player count, description, icon, hue, display order and public URL prefix. Keep existing IDs and prefixes so saved preferences and links continue to work. See [The Fifth Element](games/fifth-element/game.js) for a catalog and [Dune](games/dune/game.js) for a private route builder.
- `engine.js` holds the server rules, private state, bots and scoring. Export `minPlayers`, `defaults`, `cleanSettings`, `start`, `stop`, `pick`, `view`, `playerJoined` and `playersChanged`. The object returned by `start` and each player's filtered `view` must carry the engine ID. Use `canStart`, `bot`, `result`, `reactionStats` and `endNow` when appropriate. Cancel match timers in `stop`.
- `public/client.js` is a browser ES module. Its default export receives the room API and returns a fresh instance with `render(main, state)` plus optional `settings`, `lobby`, `tick`, `fx`, `myMove` and `stop`. Keep mutable state inside the factory. Use `api.on` for actions, `api.listen` for global listeners, `api.later` and `api.frame` for scheduled work, and `api.overlay` for elements outside the main view. Release any custom resources in `stop`.
- `public/style.css` and the game’s images, sounds and fonts are served under its public prefix. Scope selectors to the game. Keep private data outside `public/`.
- `test/*.test.js` holds game-specific tests. The shared test runner discovers them by folder.

To add a game, create a folder with a unique ID and URL prefix and restart the server. The registry and lobby discover it without edits to the shared HTML, hub or server. An invalid entry logs its folder and is skipped at startup. If a client fails to load, the host can pick another game.

## Independent controls

Keep a game's buttons, keyboard shortcuts, touch gestures and camera inputs in its own folder. For games with several bindings, export a function from `public/controls.mjs` and import it from that game's `public/client.js`. Call it once from the client factory and pass the actions it needs. Use `api.on` for delegated button actions and `api.listen` for listeners so closing the session releases both. Keep mutable state inside the factory. For continuously sampled controls, use `api.frame` and stop work on `api.signal`. Do not intercept typing or focus navigation. The server still validates all moves.

[Signal Salvage](games/signal-salvage/public/controls.mjs) binds Space to scanning. [Starlight Signal](games/starlight-signal/public/controls.mjs) uses the same key for the bell. Neither game imports the other. A self-contained page such as Pencils Down owns its inputs in that page. Keep 3D-only camera bindings under the 3D presentation even when two versions share rules.

Verify a change with `npm test -- signal-salvage` or the matching folder name. Then switch games, use the same key, return to the lobby and check that the previous game's listeners and overlays have gone. Run `npm test` to include cross-game checks.

## Shared code and releases

- [Pencils Down](games/pencils-down) owns a separate page and socket namespace. Its adapter handles party room codes and scoreboard results.
- [Splendor](games/splendor) and [3D Splendor](games/splendor-3d) have separate entry points. Only the 3D view loads the room, WebGL pieces and seat voice. Both use [shared/splendor](shared/splendor) for one rules engine, artwork, common controls and settings. Test both when changing those files.
- Dune’s offline board builder and Blender projects remain in [tools/dune](tools/dune). The 3D room reads four public art files from [Lantern Bay](rooms/lantern-bay). The [desktop relay](voice) is independent of the browser seat audio.
- [The registry](lib/game-registry.js), [party rooms](server.js), [lobby](public/hub.js) and [browser lifecycle](public/game-session.mjs) are shared infrastructure. Use a separate platform change and run the full suite when editing them.

The modules share one Node process and one deployment. Branches isolate work in progress. Merging to `main` still restarts the Render service and can interrupt active games. Schedule merges between sessions.
