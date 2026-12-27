# Lantern Table playtest

Use the scenarios that exercise the change. Run temporary rooms against a local server, isolate browser profiles, and keep test rooms off the production service. Run expensive 3D cases one at a time on a shared computer.

## Can the player see and move?

1. Open the smallest and largest supported games at a phone size such as 390 × 844, a landscape phone, a typical laptop and a large or ultrawide monitor. Capture the active decision, including real overlays. Check each expansion or scenario that changes the board outline.
2. Project the corners of the playable areas into the camera and compare with visible bounds after insets. Check actual pixel size too. If labels or pieces have shrunk, offer a closer preset, a magnifier or a readable card reader. A whole-room shot is a separate choice.
3. Drag the table at default zoom, zoom under the cursor, pinch off center, lift one finger, rotate and recenter. A tap selects one object. A drag, pinch, canceled pointer or navigation key while typing spends nothing. Test equivalent focus and tap controls. Check for cropped text, overlapping prompts and controls trapped beneath a drawer.
4. Inspect another seat. Hover previews, tap pins, cycle targets and return to the saved camera. Repeat with touch, keyboard and reduced motion. Opening a public board must preserve any draft in the player's own hand.
5. At each seat rotation, customize the zoom and stage a move. Inspect a printed piece. Its text should be upright. Press Back once and verify that the view, pending choice and game revision are unchanged.
6. Fill all private hand slots. At default zoom in each camera, test the centre, price and action symbol of every card against the actual visible hit polygon. A tilted rectangle can project into a trapezoid with bare table inside its bounding box. Check that the player panel, zoom controls and turn bar leave each target reachable in portrait and landscape.

## Does each action tell the truth?

- Deal a position with two available actions on one piece, just one on another, a blocked move, a partially met objective and a fully met one. Check the marks as the turn changes, the hand fills, a discount changes, a player undoes a move or a spectator joins. Compare the count on each objective with the engine. Check that hidden pieces never carry another seat’s private eligibility marks.

- Try zero, one, maximum and mixed unit or payment choices. Walk the full server-legal set, including exact exchange totals and optional skips. Check legal highlights and the projected cost, reward, source and destination. Verify a preview leaves the authoritative revision unchanged, a single confirmation advances it once, and a repeated or stale confirmation cannot charge twice.
- Run the tutorial using physical targets rather than relying entirely on Next. Start it before a draft and during play. Try skipping, restarting, switching languages, disconnecting and leaving. Confirm the sample cannot send real actions and return uses the latest live revision.
- Check public observer and replay projections against the network, scene, hover content and keyboard reader. Swap seats, reconnect, revoke a seat at the same revision and return to the lobby. Keep private information out of animations and audio.
- Compare a high-quality frame with a lower-cost frame, test context loss or unavailable WebGL, then return to a different game. Confirm clean release of listeners, animation loops, camera input, textures, sounds, microphone and pending timers.

## Can everyone take a seat?

- Test 1, 2, 3, 4 and 5 visible characters, then the largest supported roster. Include two people with the same model. Check that name tags clear faces and controls and that a crowded roster can reach its last player. Select a character with tall headwear. Change twice while assets load. Verify the final portrait matches the center model and the choice survives rejoining.
- In the browser network log, check that the room requests only its visible character models. In offline builds, check the same interactions without a network connection. With reduced motion enabled, check both a stationary scene and the first input after a pause.
- Check each graphics mode with a fresh browser profile. Use a new browser context for any simulated guest. Keep the real player's room, site data, settings, sound levels and microphone untouched.

## Places to look in this project

| Question | Working example |
| --- | --- |
| How does an overhead view include expansion boards? | `games/dune/public/framing.mjs`, `lens.mjs` and `games/dune/test/decisions.test.js` |
| How does the player stage a single deployment? | `games/dune/public/orders.mjs` and `board-layout.mjs` |
| How do we frame irregular layouts and public player trays? | `games/dewan/public/navigation.mjs`, `workshop.mjs` and `games/dewan/test/dewan-access.test.js` |
| How do we render small colored solids and provide a fallback? | `games/fifth-element/public/figures.mjs` and `table.mjs` |
| How do we trace a real guided turn? | `tools/dune/practice/lesson-check.cjs`, `tools/dune/check-table.cjs` and `tools/dewan/check-table.cjs` |
| How do we add a companion to the lobby and games? | `public/foyer/cast.js`, `rooms/lantern-bay/source/build_guests.py`, `public/foyer/gallery.mjs` and `test/characters.test.js` |
| How do we keep a purchase reversible across flat and 3D views? | `shared/splendor/public/controls.mjs` and `tools/splendor/check-table.cjs` |

Run `npm test -- <game-folder>` from the repository root for focused checks and `npm test` for shared changes. Where an offline builder exists, regenerate its output outside the repository and verify it with the network disabled. When a playtest finds a defect, add a small regression test that reproduces the failing behavior.

## Design references

Apply [Nielsen Norman Group's board game heuristics](https://www.nngroup.com/articles/usability-heuristics-board-games/) to state visibility and error prevention. Use the [W3C dragging guidance](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) for alternatives to gestures and [Xbox Accessibility Guideline 109](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109) for playable instruction and review. [Board Game Arena's illustrated guide](https://en.doc.boardgamearena.com/images/5/57/Guidelines_UX_new_compressed.pdf) offers additional tabletop examples.
