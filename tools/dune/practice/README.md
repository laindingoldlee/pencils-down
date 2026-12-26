# Offline practice

Build from the Pencils Down repository root with Node 18 or newer.

```sh
node tools/dune/practice/build.cjs Dune-Practice.html
```

Open the resulting HTML file directly in a current desktop browser with JavaScript and WebGL 2 enabled. It includes the models, cards, libraries, fonts and licenses. No web server or installation is required to play. Keep this file private. Its embedded assets are the same artwork used in the Dune room.

Choose a character, one to three bots, expansions and draft method. Use **Controls** for the rules, accessible view, sound and camera settings. **Controls → Return to setup** ends a match. Closing or reloading the page also ends a match. Preferences may persist where the browser permits local storage.

The build reads the live Dune engine, client and board modules. The local adapter runs the same legal moves, bot logic and public replay in one browser, with a browser RNG and an in-memory seat projection. It has no online players, microphone or persistent match storage. The bundled code and local match data can be inspected by the person running the file. Use the authenticated website for multiplayer.

For a smoke test, make Playwright and a Chromium browser available to Node, then run:

```sh
node tools/dune/practice/verify.cjs Dune-Practice.html
```

Set CHROMIUM_PATH for a custom browser executable. The test launches a fresh offline browser context and checks the draft, first human turn, replay and return to setup. It uses reduced motion and low graphics quality for software rendering.
