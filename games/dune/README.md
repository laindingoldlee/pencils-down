# Dune: Imperium 3D

The online room, the one-file practice game and the accessible controls use the same Dune rules engine. Only the original manual board at `/games/dune/table-3d.html` has a separate rules implementation.

## Start here

- **Friends and bots** — Run `npm ci` then `npm start` at the repository root. Open [the lobby](http://localhost:3000), select your avatar, create a room and choose Dune. Use **Game settings → Open Dune setup** to choose expansions and draft rules. Select **Allow spectators** before starting if you want to let late guests watch. Online friends need access to the same server. Microphones require a secure context such as HTTPS or localhost.
- **Practice without a server** — Run `node tools/dune/practice/build.cjs Dune-Practice.html` at the repository root. Open the generated file directly in a current desktop Chrome or Edge browser with WebGL 2 enabled. Choose your character and one to three practice opponents. This version has no network, room invitations or microphone. Reloading closes the match.
- **Manual table** — The earlier local sandbox is still available from setup as a separate link. It does not join the current match.

## At the 3D table

**Fit board** looks straight down and keeps the market and enabled expansion boards in view. Use **Map only** for larger spaces, **Whole table** for the player mats, or tilt the camera to see the pieces in relief. Drag to pan, pinch or scroll over a point to zoom and right-drag to orbit. Hold or right-click a piece for a close-up. **Back** returns to your previous framing with the pending choice intact. Tap the camera compass for movement buttons.

| View | Shortcut |
| --- | --- |
| Fit the board, or the leaders during the draft | B or Home |
| Whole table, seat or chamber | F, S or R |
| Hand on the table, market or battlefield | H, M or C |
| Read a hand card in full size | I, then left or right arrow |
| Pan, orbit and zoom | Arrow keys, brackets and + or − |
| Tutorial and rules | ? |

**Tutorial** opens a private sample turn in English or Traditional Chinese. Choose the sample card, send an agent to Arrakeen, preview a deployment, reveal and buy a card. Additional chapters cover the active expansions. The live match continues while you practice. Exit returns to the latest position. No tutorial move reaches the room.

The separate manual table also has overhead and angled views, drag, zoom, troop previews and undo. It remains a shared-screen sandbox where players manage pieces and resolve the rules themselves.

Open **Seats** for public counts, other viewpoints and per-player mute. **History** opens the log and lets you step through public positions. **Return live** restores your private seat. The replay stores the last 800 public revisions of this running match. Returning to the lobby ends the match. A normal disconnect retains the seat while the room still exists. Explicit removal or departure revokes private access for the rest of that match. The host can cover one absent decision at a time.

**Controls** includes the microphone, voice mute, piece sounds, reduced motion, quality and a keyboard-accessible list view. The microphone starts off. Microphone capture stops on blur, replay, game exit or disconnect. If graphics initialization fails the browser offers the list view automatically. 


## Starting a match

Choose **Dune: Imperium** in a Game Night room. Send friends the room invite. The open seats accept players as they join. Use **Add AI** to fill gaps. Select the cross beside a bot twice to open that seat for a friend before starting. To manage the room or switch games, choose **Back**.

Each expansion has a separate switch. Standard plays to 10. Rise of Ix enables Epic, with 12 points, five starting troops, a starting intrigue, and five conflicts each of tiers II and III. With both expansions enabled in Epic, Control the Spice starts in the discard and the two Experimentation cards stay in the starting deck. Immortality also enables Go to 11. Four seats use the booklet's 0-to-10 adjustment in that variant.

**Dice draft** rolls a d6 per player. Only tied players roll again, keeping their original priority group. Choose a seat or a leader from highest to lowest. Reverse that exact order and take whichever choice remains. **Reverse draft** assigns seats randomly, then offers leaders starting at the last seat. **Random** assigns both.

## Playing

- Select a hand card, then a highlighted board space. Alternatively choose a space to see all legal card combinations. Pair a Graft card with exactly one other card. Use + or − to preview troops and dreadnoughts on the battlefield. The strength and remaining units update privately as you adjust. Confirm submits the group in one move. Hold position sends none.
- Choose **Reveal hand** to stop placing agents for the round. Inspect the Market, acquire cards, then finish the reveal. P is persuasion and S is specimens. Select your player panel under Seats to read the full text of hand cards and inspect played cards and discards.
- At combat, players with units may play intrigue or pass. A play reopens the opportunity for everyone involved. After combat, resolve any dreadnought occupation, add maker spice and move the first player marker. Endgame begins at recall if the target was reached or all ten conflicts were played.
- Two seats get a non-scoring House Hagal rival. For solo practice, add at least one bot. Bots play normal seats. Military and Economic change placement preferences. Difficulty changes how much variation the bots allow in their move rankings.
- A late join opens a public view only if the host allowed spectators. Reconnecting with the same browser identity resumes a seat. The host can cover a disconnected seat one decision at a time. As with the other in-room games, a server restart loses the match.

## Printed components

The online room uses 244 non-Hagal designs. Each rule has a permanent `printId` that identifies the corresponding front in the local 3D table. Opening a market card, the conflict title, a player's leader, your hand in the seat details, or your intrigues shows the corresponding restoration. The server sends only the requesting player's private choices and cards. Printed front requests contain a design ID and no room state.

| Component | Classic | Rise of Ix | Immortality |
| --- | ---: | ---: | ---: |
| Imperium copies | 67 | 35 | 30 |
| Intrigue copies | 40 | 17 | 15 |
| Conflict pool before tier selection | 18 | 4 | 0 |
| Leaders | 8 | 6 | 0 |
| Tech tiles | 0 | 18 | 0 |
| Tleilaxu draw pile before dealing | 0 | 0 | 18 |

Corrino Genes and From the Tanks cost one and two specimens respectively. Reclaimed Forces remains available outside the draw pile. Six Skirmishes have separate IDs. Starter and reserve substitutions follow the selected expansions and variant.

## What still needs playtesting

The online rules cover all printed designs, with targeted regression tests for individual interactions. The inventory tests check identities and quantities. A legal move or a finished bot match alone cannot establish that every outcome matches the printed game.

- The engine resolves many unconditional effects immediately. It offers choices for costs, targets, opponents, combat rewards and some ordering decisions. Combinations of several automatic triggers may still need finer ordering, especially simultaneous gains, returning a card after a copy was trashed, and interrupted purchases.
- Played and revealed copies have separate internal references. Chairdog, Usurp, and effects that trash their own source refer to the intended copy. New effects should preserve this distinction.
- Voluntary specimen release is offered to the active decision maker. Two-player games still use the simplified non-scoring rival. Solo campaigns are outside this module.
- Printed backs come from the small component illustrations in the supplied booklets. They reproduce the graphics at table distance. The leader guide in particular lacks readable fine print at close range.

## Art direction and source

The creator chose the circular chamber in the supplied reference with the standing figure omitted. The ringed floor and carved walls reflect the blue-white light from the recessed wells. The table is a low dark slab with clipped corners, a fine rim and turned legs. An accepted move starts with a small wrist gesture. The agent lifts, glides and settles, followed by the troop and card. Reduced motion snaps to the accepted state.

The Blender authoring scene is [Chamber.blend](../../tools/dune/chamber/Chamber.blend). The source script next to it regenerates the room GLB. The lighting, procedural surface detail and shadows are in `public/chamber.mjs`. The browser uses the shared Three.js renderer, seat models, Tween.js trajectories and Anime.js fade. It uses short synthesized contact sounds and deterministic movement so no physics or audio server is required. [The piece library](../../tools/dune/table-3d/blender/Dune-Pieces.blend) supplies the agent, token and marker geometry. The browser uses all four board layouts and the 244 non-Hagal designs. Each setup draws only eligible designs. In a two-seat game the rival has a reserve tray and no player chair. The black Mentat moves after regular agents because the engine tracks the total available.

Artwork for the seven reverses is under `public/backs`. The shared Imperium, starting and Tleilaxu back, three Conflict levels, Intrigue and Technology come from Rise of Ix pages 2, 3 and 10. The leader guide comes from base page 3. Retain these names to swap in better scans. No private PDFs, source photographs or raw scan collection belong in this repository.

## Art and sound

The 3D table loads the shared Blender component set and the [reusable tile, board and tray forms](../../tools/dune/table-3d/blender/make_atelier.py). Printed faces are applied separately so the same forms can serve the public replay and a private hand. The three short sound files in `public/sounds` are original card, tile and troop contact effects. The piece sound switch also mutes local adjustments.

## Development

Run `npm ci` and `npm test -- dune` from the repository root with Node 18 or newer. Use `GAME_MODULES=dune npm start` to run a Dune-only lobby. With Playwright and Chromium available, `node tools/dune/check-table.cjs` checks the room over loopback. Use `node tools/dune/practice/verify.cjs Dune-Practice.html 393 852` for a phone-size run with the network disabled.

- `games/dune/printed.js` declares the effects and abilities keyed by printed ID. Use the exact inventory ID when adding or correcting a definition. Keep the short card and leader keys stable.
- `games/dune/dune-content.js` checks IDs and deck membership, then builds the physical copy pools from `tools/dune/Dune-Imperium-Inventory.json`. A missing or duplicate rule prevents the module from loading.
- `games/dune/engine.js` generates legal choices, checks seat and revision, and resolves human and bot decisions. Keep private selections and effect metadata out of other seats' views.
- `games/dune/test/printed.test.js` checks the catalogue against the 3D front manifest and exercises printed examples through the public move API. Add a regression for each rule correction.
- `games/dune/game.js` serves individual WebP fronts from the existing table bundle. Keep private scans and rulebooks out of the repository.
