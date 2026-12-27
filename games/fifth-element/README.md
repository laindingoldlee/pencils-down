# The Fifth Element

In **Game settings**, choose an item set and select **Practice** to try 20 cards. Practice is local and uses the room’s selected theme. Starting a group game closes practice. Live scoring, deck construction, reveal timing and sudden death remain in `engine.js`.

Pick the piece shown in its own color. If neither color matches, eliminate both shapes and both colors and take the only remaining piece.

Live cards have a 20-second countdown. The clock turns amber for the last three seconds. Practice measures elapsed time with no deadline. Both clocks sit beside the prompt in the angled, overhead and 2D views.

The result shows the winner’s reaction time and your own attempt. A correct pick up to 100 ms behind the winner shows **Near miss** and the exact difference. It counts toward reaction statistics without awarding a second card. The last result remains below the next prompt, including after a reconnect. Your individual gap and final near-miss count are personal.

| Action | Input |
| --- | --- |
| Pick a piece | Tap, press the mouse button, use 1–5 or activate a focused piece |
| View directly from above | **Overhead** or **V** |
| Show more depth | **Angled** or **V** |
| Use the original illustrations | **2D** |
| Show color names on clues and pieces | **Colors**, shown as three circles on small screens |
| Close the rules or leave practice | **Escape** |

The browser remembers the view and color labels locally. Your camera cannot move anyone else’s pieces or change your hit targets. Screen readers get labels for each shape and color. The display respects reduced motion and the room’s sound volume.

## Presentation

The client shows the supplied SVG artwork immediately. A single Three.js renderer replaces the illustrations when WebGL 2 is ready. If the graphics context is lost or a theme lacks a model, the current round continues with the same controls and original illustrations.

- `public/figures.mjs` defines each model by icon filename. `public/mould.mjs` merges the parts into one mesh with a centered footprint and neutral vertex shading. Use a unique filename for a new silhouette.
- `public/table.mjs` applies the theme paints and uses Three.js and TSL from the room’s import map. It draws on demand. The two clue models use only the visible shape, paint, rotation and size.
- `public/controls.mjs` implements one-press input and short local card and piece sounds. `public/client.js` owns the practice and live views.

## Verification

From the repository root run `npm test -- fifth-element` for model, input, card and room checks. The optional local browser check uses Playwright and a local Chromium executable. Set `CHROMIUM_PATH` if needed.

```sh
node tools/fifth-element/playcheck.cjs --all --round --crowded
node tools/fifth-element/playcheck.cjs --desktop
node tools/fifth-element/check-timing.cjs
```

The first command checks every theme with reduced motion and emulated touch, plays a full solo round and joins a room with up to 20 seats. The desktop run checks mouse input, camera controls and deliberate graphics context loss with a successful follow-up pick. Captures stay under the ignored `tools/fifth-element/checks/` directory.

The timing check simulates two closely spaced picks in a private loopback room. It checks the live clock, personal gap, next-card recap, wrong answers, touch targets and final count at desktop and mobile sizes.
